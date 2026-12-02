const { withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const workingHoursRepo = require('../repositories/workingHoursRepository');

/** Always returns 7 entries (0 = Sunday ... 6 = Saturday); closed days have isOpen = false. */
async function getSchedule(businessId) {
  const rows = await workingHoursRepo.listByBusiness(businessId);
  const byDay = new Map(rows.map((r) => [r.dayOfWeek, r]));
  return Array.from({ length: 7 }, (_, dayOfWeek) => {
    const r = byDay.get(dayOfWeek);
    return r
      ? { ...r, isOpen: true }
      : { dayOfWeek, isOpen: false, startTime: null, endTime: null, breakStart: null, breakEnd: null };
  });
}

function parseDays(input) {
  if (!input || !Array.isArray(input.days) || input.days.length === 0 || input.days.length > 7) {
    throw AppError.badRequest('Provide a "days" array with up to 7 entries.');
  }
  const v = new Validator();
  const seen = new Set();
  const open = [];

  input.days.forEach((d, i) => {
    const key = `days.${i}`;
    if (!d || !Number.isInteger(d.dayOfWeek) || d.dayOfWeek < 0 || d.dayOfWeek > 6) {
      return v.fail(key, 'dayOfWeek must be an integer from 0 (Sunday) to 6 (Saturday).');
    }
    if (seen.has(d.dayOfWeek)) return v.fail(key, 'Duplicate day.');
    seen.add(d.dayOfWeek);
    if (!d.isOpen) return null;

    const startTime = v.time(d.startTime, `${key}.startTime`);
    const endTime = v.time(d.endTime, `${key}.endTime`);
    if (startTime >= endTime) v.fail(`${key}.endTime`, 'Closing time must be after opening time.');

    const hasBreak = Boolean(d.breakStart || d.breakEnd);
    let breakStart = null;
    let breakEnd = null;
    if (hasBreak) {
      breakStart = v.time(d.breakStart, `${key}.breakStart`);
      breakEnd = v.time(d.breakEnd, `${key}.breakEnd`);
      if (breakStart >= breakEnd) v.fail(`${key}.breakEnd`, 'Break end must be after break start.');
      else if (breakStart < startTime || breakEnd > endTime) {
        v.fail(`${key}.breakStart`, 'Break must be within working hours.');
      }
    }
    return open.push({ dayOfWeek: d.dayOfWeek, startTime, endTime, breakStart, breakEnd });
  });

  v.throwIfInvalid();
  return { open, submittedDays: [...seen] };
}

/**
 * Replaces the schedule for the submitted days in one transaction.
 * Days that are not part of the payload are left untouched.
 */
async function updateSchedule(businessId, input) {
  const { open, submittedDays } = parseDays(input);
  await withTransaction(async (client) => {
    await client.query('DELETE FROM working_hours WHERE business_id = $1 AND day_of_week = ANY($2::int[])', [
      businessId,
      submittedDays,
    ]);
    for (const day of open) await workingHoursRepo.insert(client, businessId, day);
  });
  return getSchedule(businessId);
}

module.exports = { getSchedule, updateSchedule };
