const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const { parseDate, nowInZone } = require('../utils/time');
const blockedDateRepo = require('../repositories/blockedDateRepository');
const staffRepo = require('../repositories/staffRepository');

const UNIQUE_VIOLATION = '23505';

/** Upcoming days off (today onwards, Europe/Istanbul). */
const list = (businessId) => blockedDateRepo.listFrom(businessId, nowInZone().date);

async function create(businessId, input) {
  const v = new Validator();
  if (!parseDate(input.date)) v.fail('date', 'Date must be a valid YYYY-MM-DD value.');
  else if (input.date < nowInZone().date) v.fail('date', 'Date cannot be in the past.');
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (reason.length > 200) v.fail('reason', 'Reason must be at most 200 characters.');
  // null / missing / "" = the whole business
  const staffId = input.staffId === undefined || input.staffId === null || input.staffId === '' ? null : v.integer(input.staffId, 'staffId', { label: 'Staff member' });
  v.throwIfInvalid();

  if (staffId !== null && !(await staffRepo.findById(businessId, staffId))) throw AppError.notFound('Staff member not found.');

  try {
    return await blockedDateRepo.create(businessId, { date: input.date, staffId, reason: reason || null });
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) {
      throw AppError.conflict('This date is already marked as a day off.', 'DUPLICATE_BLOCKED_DATE');
    }
    throw err;
  }
}

async function remove(businessId, id) {
  if (!(await blockedDateRepo.remove(businessId, id))) throw AppError.notFound('Day off not found.');
}

module.exports = { list, create, remove };
