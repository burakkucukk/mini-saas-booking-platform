const { withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const { APP_TIME_ZONE, TIME_RE, toMinutes, toHHMM, parseDate, dayOfWeek, zonedToUtc, nowInZone } = require('../utils/time');
const { calculateSlots } = require('./slotCalculator');
const businessRepo = require('../repositories/businessRepository');
const serviceRepo = require('../repositories/serviceRepository');
const workingHoursRepo = require('../repositories/workingHoursRepository');
const appointmentRepo = require('../repositories/appointmentRepository');

const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;
const MS_PER_MIN = 60000;

async function requireBusiness(slug) {
  const business = await businessRepo.findBySlug(slug);
  if (!business) throw AppError.notFound('Business not found.');
  return business;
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

/** Public profile: business name + bookable services (step 1 of the booking flow). */
async function getProfile(slug) {
  const business = await requireBusiness(slug);
  const services = await serviceRepo.listByBusiness(business.id);
  return { business: { name: business.name, slug: business.slug }, services };
}

/** Free start times for one day: working hours minus break, existing bookings and (for today) the past. */
async function getSlots(slug, { date: rawDate, serviceId: rawServiceId }) {
  const v = new Validator();
  const date = parseDate(rawDate);
  if (!date) v.fail('date', 'Date must be a valid YYYY-MM-DD value.');
  const serviceId = v.integer(rawServiceId, 'serviceId', { label: 'Service' });
  v.throwIfInvalid();

  const business = await requireBusiness(slug);
  const service = await requireService(business.id, serviceId);

  let slots = [];
  const hours = await workingHoursRepo.findByDay(business.id, dayOfWeek(date));
  const earliestMin = earliestStart(rawDate);
  if (hours && earliestMin !== Infinity) {
    const dayStart = zonedToUtc(date, 0);
    const dayEnd = zonedToUtc(date, 24 * 60);
    const booked = await appointmentRepo.listActiveBetween(business.id, dayStart, dayEnd);
    const busy = booked.map((a) => ({
      startMin: Math.round((a.startAt - dayStart) / MS_PER_MIN),
      endMin: Math.round((a.endAt - dayStart) / MS_PER_MIN),
    }));
    slots = calculateSlots(hours, service.durationMin, busy, { earliestMin });
  }
  return { date: rawDate, timeZone: APP_TIME_ZONE, service, slots };
}

function parseBooking(input) {
  const v = new Validator();
  const date = parseDate(input.date);
  if (!date) v.fail('date', 'Date must be a valid YYYY-MM-DD value.');
  if (typeof input.time !== 'string' || !TIME_RE.test(input.time)) v.fail('time', 'Time must be in HH:MM format.');
  const clientPhone = v.string(input.clientPhone, 'clientPhone', { max: 30, label: 'Phone' });
  if (clientPhone && !PHONE_RE.test(clientPhone)) v.fail('clientPhone', 'Enter a valid phone number.');
  const notes = typeof input.notes === 'string' ? input.notes.trim() : '';
  if (notes.length > 500) v.fail('notes', 'Notes must be at most 500 characters.');
  const data = {
    serviceId: v.integer(input.serviceId, 'serviceId', { label: 'Service' }),
    clientName: v.string(input.clientName, 'clientName', { min: 2, max: 100, label: 'Name' }),
    clientPhone,
    notes: notes || null,
  };
  v.throwIfInvalid();
  return { ...data, date, dateStr: input.date, time: input.time };
}

/**
 * Atomic booking: BEGIN -> lock business row (SELECT ... FOR UPDATE) -> overlap check -> INSERT -> COMMIT.
 * An overlap throws 409, so withTransaction ROLLBACKs and always releases the client.
 */
async function createAppointment(slug, input) {
  const booking = parseBooking(input);
  const business = await requireBusiness(slug);
  const service = await requireService(business.id, booking.serviceId);

  // The requested time must be a valid slot ignoring other bookings (open day, inside hours, outside break, not in the past).
  const hours = await workingHoursRepo.findByDay(business.id, dayOfWeek(booking.date));
  const earliestMin = earliestStart(booking.dateStr);
  const valid =
    earliestMin !== Infinity && calculateSlots(hours, service.durationMin, [], { earliestMin }).includes(booking.time);
  if (!valid) {
    throw new AppError(422, 'SLOT_NOT_AVAILABLE', 'This time is not available for booking. Please pick another slot.');
  }

  const startMin = toMinutes(booking.time);
  const startAt = zonedToUtc(booking.date, startMin);
  const endAt = zonedToUtc(booking.date, startMin + service.durationMin);

  const row = await withTransaction(async (client) => {
    await businessRepo.lockForBooking(client, business.id);
    if (await appointmentRepo.existsOverlap(client, business.id, startAt, endAt)) {
      throw AppError.conflict('This time slot was just booked by someone else. Please choose another time.', 'SLOT_TAKEN');
    }
    return appointmentRepo.insert(client, business.id, {
      serviceId: service.id,
      clientName: booking.clientName,
      clientPhone: booking.clientPhone,
      startAt,
      endAt,
      notes: booking.notes,
    });
  });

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
      service,
    },
    business: { name: business.name, slug: business.slug },
  };
}

module.exports = { getProfile, getSlots, createAppointment };
