const { withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const { APP_TIME_ZONE, parseDate, zonedToUtc } = require('../utils/time');
const businessRepo = require('../repositories/businessRepository');
const appointmentRepo = require('../repositories/appointmentRepository');
const { bookForBusiness } = require('./publicBookingService');
const notificationService = require('./notificationService');
const waitlistService = require('./waitlistService');

const STATUSES = ['confirmed', 'completed', 'cancelled', 'no_show'];
const MAX_RANGE_DAYS = 93;
const MS_PER_DAY = 86400000;

const percent = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);

function parseRange(query) {
  const v = new Validator();
  const today = new Date().toLocaleDateString('en-CA', { timeZone: APP_TIME_ZONE });
  const startStr = query.start || today;
  const endStr = query.end || startStr;
  const start = parseDate(startStr);
  const end = parseDate(endStr);
  if (!start) v.fail('start', 'Start must be a valid YYYY-MM-DD date.');
  if (!end) v.fail('end', 'End must be a valid YYYY-MM-DD date.');
  v.throwIfInvalid();

  // The range includes the end day: [start 00:00, the day after end 00:00).
  const days = Math.round((Date.UTC(end.y, end.m - 1, end.d) - Date.UTC(start.y, start.m - 1, start.d)) / MS_PER_DAY) + 1;
  if (days < 1) v.fail('end', 'End date must not be before the start date.');
  else if (days > MAX_RANGE_DAYS) v.fail('end', `The date range can span at most ${MAX_RANGE_DAYS} days.`);
  v.throwIfInvalid();

  return { from: zonedToUtc(start, 0), to: zonedToUtc(start, days * 24 * 60), startStr, endStr };
}

/** Appointments in a date range (+ optional staff/status filters) with mini statistics for the same range. */
async function list(businessId, query) {
  const v = new Validator();
  const { from, to, startStr, endStr } = parseRange(query);
  const staffId = query.staffId ? v.integer(query.staffId, 'staffId', { label: 'Staff member' }) : null;
  const status = query.status || null;
  if (status && !STATUSES.includes(status)) v.fail('status', `Status must be one of: ${STATUSES.join(', ')}.`);
  v.throwIfInvalid();

  const [appointments, counts] = await Promise.all([
    appointmentRepo.listDetailed(businessId, { from, to, staffId, status }),
    appointmentRepo.statusCounts(businessId, { from, to, staffId }),
  ]);
  return {
    range: { start: startStr, end: endStr },
    appointments,
    stats: {
      total: counts.total,
      cancelled: counts.cancelled,
      completedRate: percent(counts.completed, counts.total),
      noShowRate: percent(counts.noShow, counts.total),
    },
  };
}

/** Walk-in / phone booking: same atomic, per-staff conflict-checked transaction as the public flow. */
async function createWalkIn(businessId, input) {
  const business = await businessRepo.findById(businessId);
  if (!business) throw AppError.notFound('Business not found.');
  const { appointment } = await bookForBusiness(business, input);
  await notificationService.notifyBookingCreated(appointment.id, { walkIn: true });
  return { appointment: await appointmentRepo.findDetailed(null, businessId, appointment.id) };
}

/**
 * Changes the status. Restoring a cancelled appointment re-checks the staff member's calendar under the
 * business lock, so a "Restore" can never create a double booking (409 SLOT_TAKEN).
 */
async function updateStatus(businessId, id, status) {
  if (!STATUSES.includes(status)) {
    throw AppError.badRequest('Please fix the highlighted fields.', { status: `Status must be one of: ${STATUSES.join(', ')}.` });
  }

  const previous = await withTransaction(async (client) => {
    await businessRepo.lockForBooking(client, businessId);
    const current = await appointmentRepo.lockById(client, businessId, id);
    if (!current) throw AppError.notFound('Appointment not found.');
    if (current.status === 'cancelled' && status !== 'cancelled') {
      const conflict = await appointmentRepo.hasStaffConflict(client, businessId, current.staffId, current.startAt, current.endAt, id);
      if (conflict) throw AppError.conflict('This time slot is now taken, so the appointment cannot be restored.', 'SLOT_TAKEN');
    }
    await appointmentRepo.updateStatus(client, businessId, id, status);
    return current;
  });
  // Only a real change notifies the customer (re-sending the same status is a no-op).
  const previousStatus = previous.status;
  if (previousStatus !== status) await notificationService.notifyStatusChanged(id, status);
  // A confirmed booking that becomes cancelled frees its slot for the waitlist.
  if (status === 'cancelled' && previousStatus !== 'cancelled') {
    await waitlistService.notifyWaitlistForFreedSlot({
      businessId,
      staffId: previous.staffId,
      startAt: previous.startAt,
      customerId: previous.customerId,
    });
  }
  return { appointment: await appointmentRepo.findDetailed(null, businessId, id) };
}

async function updateNotes(businessId, id, input) {
  const raw = input.businessNotes;
  if (raw !== null && typeof raw !== 'string') {
    throw AppError.badRequest('Please fix the highlighted fields.', { businessNotes: 'Notes must be text.' });
  }
  const notes = (raw || '').trim();
  if (notes.length > 1000) {
    throw AppError.badRequest('Please fix the highlighted fields.', { businessNotes: 'Notes must be at most 1000 characters.' });
  }
  if (!(await appointmentRepo.updateBusinessNotes(businessId, id, notes || null))) throw AppError.notFound('Appointment not found.');
  return { appointment: await appointmentRepo.findDetailed(null, businessId, id) };
}

module.exports = { list, createWalkIn, updateStatus, updateNotes };
