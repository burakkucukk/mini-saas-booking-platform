const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const { parseDate, nowInZone } = require('../utils/time');
const businessRepo = require('../repositories/businessRepository');
const serviceRepo = require('../repositories/serviceRepository');
const waitlistRepo = require('../repositories/waitlistRepository');
const { requireActiveStaff } = require('./publicBookingService');
const notificationService = require('./notificationService');

/** "Mon, Dec 8" for a YYYY-MM-DD date (calendar date, no time zone shift). */
function formatDay(dateStr) {
  const { y, m, d } = parseDate(dateStr);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
}

/** Local (Europe/Istanbul) calendar date of an instant, as YYYY-MM-DD. */
const localDate = (instant) => nowInZone(new Date(instant)).date;

async function resolveBusiness({ businessId, slug }) {
  let business = null;
  if (typeof slug === 'string' && slug.trim()) business = await businessRepo.findBySlug(slug.trim().toLowerCase());
  else if (businessId !== undefined && businessId !== null && businessId !== '') {
    const id = Number(businessId);
    if (Number.isInteger(id) && id > 0) {
      const found = await businessRepo.findById(id);
      business = found ? await businessRepo.findBySlug(found.slug) : null;
    }
  } else {
    throw AppError.badRequest('Please fix the highlighted fields.', { businessId: 'Business is required.' });
  }
  if (!business) throw AppError.notFound('Business not found.');
  if (business.status === 'suspended') throw new AppError(403, 'BUSINESS_SUSPENDED', 'This business is currently unavailable.');
  return business;
}

async function join(customerId, input) {
  const v = new Validator();
  const date = parseDate(input.date);
  if (!date) v.fail('date', 'Date must be a valid YYYY-MM-DD value.');
  const serviceId = v.integer(input.serviceId, 'serviceId', { label: 'Service' });
  let staffId = null;
  if (input.staffId !== undefined && input.staffId !== null && input.staffId !== '' && input.staffId !== 'any') {
    staffId = v.integer(input.staffId, 'staffId', { label: 'Staff member' });
  }
  v.throwIfInvalid();
  if (input.date < nowInZone().date) {
    throw new AppError(422, 'DATE_IN_PAST', 'You cannot join the waitlist for a past date.');
  }

  const business = await resolveBusiness(input);
  if (!(await serviceRepo.findById(business.id, serviceId))) throw AppError.notFound('Service not found.');
  await requireActiveStaff(business.id, staffId);

  const id = await waitlistRepo.insertActive({ businessId: business.id, customerId, serviceId, staffId, targetDate: input.date });
  if (id === null) throw AppError.conflict('You are already on the waitlist for this day.', 'ALREADY_ON_WAITLIST');
  return { entry: await waitlistRepo.findById(id) };
}

async function list(customerId) {
  return { entries: await waitlistRepo.listForCustomer(customerId, nowInZone().date) };
}

async function leave(customerId, id) {
  if (!(await waitlistRepo.cancelForCustomer(customerId, id))) throw AppError.notFound('Waitlist entry not found.');
  return { cancelled: true };
}

async function listForBusiness(businessId) {
  const entries = await waitlistRepo.listActiveForBusiness(businessId, nowInZone().date);
  return { entries, total: entries.length };
}

/**
 * A slot was freed (cancel / reschedule / owner cancel): notifies matching waitlist customers.
 * Never throws - the cancel / reschedule that triggered it must not fail because of the waitlist.
 */
async function notifyWaitlistForFreedSlot({ businessId, staffId, startAt, customerId }) {
  try {
    const targetDate = localDate(startAt);
    if (targetDate < nowInZone().date) return 0;
    const matches = await waitlistRepo.claimMatching({ businessId, targetDate, staffId, excludeCustomerId: customerId });
    if (!matches.length) return 0;
    const business = await businessRepo.findById(businessId);
    if (!business) return 0;
    for (const match of matches) {
      await notificationService.createNotification({
        userId: match.customerId,
        type: 'waitlist_slot_opened',
        title: 'A slot opened up',
        message: `A slot opened up at ${business.name} on ${formatDay(targetDate)} — book now!`,
        link: `/book/${business.slug}`,
      });
    }
    return matches.length;
  } catch (err) {
    console.error('Waitlist notification failed:', err.message);
    return 0;
  }
}

module.exports = { join, list, leave, listForBusiness, notifyWaitlistForFreedSlot };
