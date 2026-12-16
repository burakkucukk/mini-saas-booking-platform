const { withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const { normalizeMobile, PHONE_ERROR } = require('../utils/phone');
const { APP_TIME_ZONE, TIME_RE, toMinutes, toHHMM, parseDate, dayOfWeek, zonedToUtc, nowInZone } = require('../utils/time');
const { calculateSlots, freeStaffIds } = require('./slotCalculator');
const businessRepo = require('../repositories/businessRepository');
const serviceRepo = require('../repositories/serviceRepository');
const staffRepo = require('../repositories/staffRepository');
const blockedDateRepo = require('../repositories/blockedDateRepository');
const workingHoursRepo = require('../repositories/workingHoursRepository');
const appointmentRepo = require('../repositories/appointmentRepository');
const photoRepo = require('../repositories/photoRepository');
const waitlistRepo = require('../repositories/waitlistRepository');
const notificationService = require('./notificationService');

const MS_PER_MIN = 60000;

async function requireBusiness(slug) {
  const business = await businessRepo.findBySlug(slug);
  if (!business) throw AppError.notFound('Business not found.');
  if (business.status === 'suspended') {
    throw new AppError(403, 'BUSINESS_SUSPENDED', 'This business is currently unavailable.');
  }
  const { status, ...profile } = business;
  return profile;
}

async function requireService(businessId, serviceId) {
  const service = await serviceRepo.findById(businessId, serviceId);
  if (!service) throw AppError.notFound('Service not found.');
  return service;
}

/** Minute from which slots may start on `dateStr`: 0 for the future, "now" for today, Infinity for the past. */
function earliestStart(dateStr) {
  const today = nowInZone();
  if (dateStr < today.date) return Infinity;
  return dateStr === today.date ? today.minutes + 1 : 0;
}

/** Empty / "any" -> null (Any Available); otherwise a validated staff id. */
function parseStaffChoice(value, v) {
  if (value === undefined || value === null || value === '' || value === 'any') return null;
  return v.integer(value, 'staffId', { label: 'Staff member' });
}

/** A chosen staff member must be an active member of this business, otherwise 404. */
async function requireActiveStaff(businessId, staffId) {
  if (staffId == null) return;
  const member = await staffRepo.findById(businessId, staffId);
  if (!member || !member.isActive) throw AppError.notFound('Staff member not found.');
}

/**
 * Active staff for one date, each with their day-off flag and (optionally) their busy intervals,
 * in the shape expected by the pure slot calculator.
 */
async function loadStaffDay(businessId, dateStr, date, { withBusy }) {
  const [staff, blocked] = await Promise.all([staffRepo.listActive(businessId), blockedDateRepo.listForDate(businessId, dateStr)]);
  const businessClosed = blocked.some((b) => b.staffId === null);
  const offIds = new Set(blocked.map((b) => b.staffId));

  const dayStart = zonedToUtc(date, 0);
  const booked = withBusy ? await appointmentRepo.listActiveBetween(businessId, dayStart, zonedToUtc(date, 24 * 60)) : [];

  return staff.map((s) => ({
    id: s.id,
    isOff: businessClosed || offIds.has(s.id),
    busy: booked
      .filter((a) => a.staffId === s.id)
      .map((a) => ({
        startMin: Math.round((a.startAt - dayStart) / MS_PER_MIN),
        endMin: Math.round((a.endAt - dayStart) / MS_PER_MIN),
      })),
  }));
}

/** Public profile: business details + bookable services + active staff. */
async function getProfile(slug) {
  const business = await requireBusiness(slug);
  const { id } = business;
  const [services, staff, photos] = await Promise.all([serviceRepo.listByBusiness(id), staffRepo.listActive(id), photoRepo.listByBusiness(id)]);
  return {
    business: { ...business, photos },
    services,
    staff: staff.map((s) => ({ id: s.id, name: s.name, title: s.title })),
  };
}

/** Free start times for one day: working hours minus break, days off, existing bookings and (for today) the past. */
async function getSlots(slug, { date: rawDate, serviceId: rawServiceId, staffId: rawStaffId }) {
  const v = new Validator();
  const date = parseDate(rawDate);
  if (!date) v.fail('date', 'Date must be a valid YYYY-MM-DD value.');
  const serviceId = v.integer(rawServiceId, 'serviceId', { label: 'Service' });
  const staffId = parseStaffChoice(rawStaffId, v);
  v.throwIfInvalid();

  const business = await requireBusiness(slug);
  const service = await requireService(business.id, serviceId);
  await requireActiveStaff(business.id, staffId);

  let slots = [];
  const hours = await workingHoursRepo.findByDay(business.id, dayOfWeek(date));
  const earliestMin = earliestStart(rawDate);
  if (hours && earliestMin !== Infinity) {
    const staff = await loadStaffDay(business.id, rawDate, date, { withBusy: true });
    slots = calculateSlots(hours, service.durationMin, staff, { staffId, earliestMin });
  }
  return { date: rawDate, timeZone: APP_TIME_ZONE, service, staffId, slots };
}

function parseBooking(input) {
  const v = new Validator();
  const date = parseDate(input.date);
  if (!date) v.fail('date', 'Date must be a valid YYYY-MM-DD value.');
  if (typeof input.time !== 'string' || !TIME_RE.test(input.time)) v.fail('time', 'Time must be in HH:MM format.');
  const clientName = v.string(input.clientName, 'clientName', { min: 2, max: 100, label: 'Name' });
  const clientPhone = normalizeMobile(input.clientPhone);
  if (!clientPhone) v.fail('clientPhone', PHONE_ERROR);
  const notes = typeof input.notes === 'string' ? input.notes.trim() : '';
  if (notes.length > 500) v.fail('notes', 'Notes must be at most 500 characters.');
  const serviceId = v.integer(input.serviceId, 'serviceId', { label: 'Service' });
  const staffId = parseStaffChoice(input.staffId, v);
  v.throwIfInvalid();
  return { serviceId, staffId, clientName, clientPhone, notes: notes || null, date, dateStr: input.date, time: input.time };
}

/**
 * Atomic booking: BEGIN -> lock business row (SELECT ... FOR UPDATE) -> per-staff overlap check -> INSERT -> COMMIT.
 * A specific staff member is checked on their own; "Any Available" takes the first free staff member under the lock.
 * No free staff member throws 409, so withTransaction ROLLBACKs and always releases the client.
 */
async function bookForBusiness(business, input, customerId = null) {
  const booking = parseBooking(input);
  const service = await requireService(business.id, booking.serviceId);
  await requireActiveStaff(business.id, booking.staffId);

  // Pre-check ignoring other bookings: open day, on the grid, outside the break, not in the past, someone not on leave.
  const hours = await workingHoursRepo.findByDay(business.id, dayOfWeek(booking.date));
  const earliestMin = earliestStart(booking.dateStr);
  const startMin = toMinutes(booking.time);
  const staffDay = await loadStaffDay(business.id, booking.dateStr, booking.date, { withBusy: false });
  const onGrid =
    earliestMin !== Infinity &&
    calculateSlots(hours, service.durationMin, staffDay, { staffId: booking.staffId, earliestMin }).includes(booking.time);
  const candidates = onGrid ? freeStaffIds(hours, startMin, service.durationMin, staffDay, booking.staffId) : [];
  if (!candidates.length) {
    throw new AppError(422, 'SLOT_NOT_AVAILABLE', 'This time is not available for booking. Please pick another slot.');
  }

  const startAt = zonedToUtc(booking.date, startMin);
  const endAt = zonedToUtc(booking.date, startMin + service.durationMin);

  const { row, staffId } = await withTransaction(async (client) => {
    await businessRepo.lockForBooking(client, business.id);
    const busy = await appointmentRepo.listBusyStaffIds(client, business.id, startAt, endAt);
    const assigned = candidates.find((id) => !busy.has(id));
    if (assigned === undefined) {
      throw AppError.conflict('This time slot was just booked by someone else. Please choose another time.', 'SLOT_TAKEN');
    }
    const inserted = await appointmentRepo.insert(client, business.id, {
      serviceId: service.id,
      staffId: assigned,
      customerId,
      clientName: booking.clientName,
      clientPhone: booking.clientPhone,
      startAt,
      endAt,
      notes: booking.notes,
      priceSnapshot: service.price,
    });
    return { row: inserted, staffId: assigned };
  });

  const member = await staffRepo.findById(business.id, staffId);
  return {
    appointment: {
      id: row.id,
      status: row.status,
      date: booking.dateStr,
      startTime: booking.time,
      endTime: toHHMM(startMin + service.durationMin),
      startAt: row.start_at,
      endAt: row.end_at,
      clientName: row.client_name,
      clientPhone: row.client_phone,
      notes: row.notes,
      priceSnapshot: Number(row.price_snapshot),
      service,
      staff: { id: member.id, name: member.name, title: member.title },
    },
    business: { name: business.name, slug: business.slug, address: business.address, phone: business.phone },
  };
}

/** The booking is already committed, so a waitlist failure is only logged. */
async function closeWaitlistAfterBooking(businessId, customerId, targetDate) {
  try {
    await waitlistRepo.cancelForBooking({ businessId, customerId, targetDate });
  } catch (err) {
    console.error('Waitlist cleanup failed:', err.message);
  }
}

/** Public booking: the business is resolved from the URL slug. */
async function createAppointment(slug, input, customerId = null) {
  const business = await requireBusiness(slug);
  const result = await bookForBusiness(business, input, customerId);
  // result.appointment.date is the Europe/Istanbul calendar date of the booking.
  if (customerId) await closeWaitlistAfterBooking(business.id, customerId, result.appointment.date);
  await notificationService.notifyBookingCreated(result.appointment.id);
  return result;
}

module.exports = { getProfile, getSlots, createAppointment, bookForBusiness, loadStaffDay, earliestStart, requireActiveStaff };
