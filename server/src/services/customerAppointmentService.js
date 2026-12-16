const { withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const { TIME_RE, toMinutes, toHHMM, parseDate, dayOfWeek, zonedToUtc } = require('../utils/time');
const { calculateSlots, freeStaffIds } = require('./slotCalculator');
const { canModifyAppointment, MIN_NOTICE_MINUTES } = require('./policyService');
const { loadStaffDay, earliestStart, requireActiveStaff } = require('./publicBookingService');
const businessRepo = require('../repositories/businessRepository');
const workingHoursRepo = require('../repositories/workingHoursRepository');
const appointmentRepo = require('../repositories/appointmentRepository');
const notificationService = require('./notificationService');
const waitlistService = require('./waitlistService');

const withPolicy = (appointment, now = new Date()) => {
  const modifiable = canModifyAppointment(appointment, now);
  return { ...appointment, canCancel: modifiable, canReschedule: modifiable };
};

/** All of the customer's appointments, each flagged with what the 2-hour rule allows right now. */
async function list(customerId) {
  const now = new Date();
  const appointments = await appointmentRepo.listForCustomer(customerId);
  return { appointments: appointments.map((a) => withPolicy(a, now)) };
}

async function requireOwned(customerId, id) {
  const appointment = await appointmentRepo.findForCustomer(customerId, id);
  if (!appointment) throw AppError.notFound('Appointment not found.');
  return appointment;
}

/** Shared guards for cancel / reschedule, evaluated on the row that is locked inside the transaction. */
function assertModifiable(locked, windowCode, action) {
  if (locked.status !== 'confirmed') {
    throw AppError.conflict(`Only confirmed appointments can be ${action}.`, 'APPOINTMENT_NOT_ACTIVE');
  }
  if (!canModifyAppointment(locked)) {
    const hours = MIN_NOTICE_MINUTES / 60;
    throw new AppError(
      422,
      windowCode,
      `Appointments cannot be ${action} less than ${hours} hours before they start. Please contact the business directly.`
    );
  }
}

async function cancel(customerId, id) {
  const freed = await withTransaction(async (client) => {
    const locked = await appointmentRepo.lockForCustomer(client, customerId, id);
    if (!locked) throw AppError.notFound('Appointment not found.');
    assertModifiable(locked, 'CANCELLATION_WINDOW_PASSED', 'cancelled');
    await appointmentRepo.setStatusForCustomer(client, customerId, id, 'cancelled');
    return { businessId: locked.businessId, staffId: locked.staffId, startAt: locked.startAt, customerId };
  });
  await notificationService.notifyCustomerCancelled(id);
  await waitlistService.notifyWaitlistForFreedSlot(freed);
  return { appointment: withPolicy(await requireOwned(customerId, id)) };
}

/** "keep" (default) = same staff member, "any" = first free member, otherwise a specific staff id. */
function parseStaffChoice(value, v) {
  if (value === undefined || value === null || value === '') return 'keep';
  if (value === 'any') return null;
  return v.integer(value, 'staffId', { label: 'Staff member' });
}

/**
 * Atomic reschedule: BEGIN -> lock business row -> lock the appointment -> re-check the 2-hour rule ->
 * per-staff conflict check (ignoring this appointment itself) -> UPDATE -> COMMIT.
 * The old slot is released and the new one claimed in the same transaction; a taken slot throws 409 (ROLLBACK).
 */
async function reschedule(customerId, id, input) {
  const v = new Validator();
  const date = parseDate(input.date);
  if (!date) v.fail('date', 'Date must be a valid YYYY-MM-DD value.');
  if (typeof input.time !== 'string' || !TIME_RE.test(input.time)) v.fail('time', 'Time must be in HH:MM format.');
  const choice = parseStaffChoice(input.staffId, v);
  v.throwIfInvalid();

  const current = await requireOwned(customerId, id);
  const businessId = current.business.id;
  const staffId = choice === 'keep' ? current.staff.id : choice;
  await requireActiveStaff(businessId, staffId);

  // Pre-check ignoring other bookings: open day, on the 30-minute grid, outside the break, not in the past, not on leave.
  const durationMin = current.service.durationMin;
  const startMin = toMinutes(input.time);
  const hours = await workingHoursRepo.findByDay(businessId, dayOfWeek(date));
  const earliestMin = earliestStart(input.date);
  const staffDay = await loadStaffDay(businessId, input.date, date, { withBusy: false });
  const onGrid = earliestMin !== Infinity && calculateSlots(hours, durationMin, staffDay, { staffId, earliestMin }).includes(input.time);
  const candidates = onGrid ? freeStaffIds(hours, startMin, durationMin, staffDay, staffId) : [];
  if (!candidates.length) {
    throw new AppError(422, 'SLOT_NOT_AVAILABLE', 'This time is not available for booking. Please pick another slot.');
  }

  const startAt = zonedToUtc(date, startMin);
  const endAt = zonedToUtc(date, startMin + durationMin);

  const freed = await withTransaction(async (client) => {
    await businessRepo.lockForBooking(client, businessId);
    const locked = await appointmentRepo.lockForCustomer(client, customerId, id);
    if (!locked) throw AppError.notFound('Appointment not found.');
    assertModifiable(locked, 'RESCHEDULE_WINDOW_PASSED', 'rescheduled');

    let assigned;
    for (const candidate of candidates) {
      if (!(await appointmentRepo.hasStaffConflict(client, businessId, candidate, startAt, endAt, id))) {
        assigned = candidate;
        break;
      }
    }
    if (assigned === undefined) {
      throw AppError.conflict('This time slot was just booked by someone else. Please choose another time.', 'SLOT_TAKEN');
    }
    await appointmentRepo.reschedule(client, customerId, id, { staffId: assigned, startAt, endAt });
    return { businessId, staffId: locked.staffId, startAt: locked.startAt, customerId };
  });

  await notificationService.notifyCustomerRescheduled(id);
  await waitlistService.notifyWaitlistForFreedSlot(freed); // the old slot is free again
  const appointment = await requireOwned(customerId, id);
  return { appointment: withPolicy(appointment), newTime: toHHMM(startMin) };
}

module.exports = { list, cancel, reschedule };
