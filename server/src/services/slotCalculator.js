// Pure slot calculation: no database, no clock, no time zone. Everything is "minutes since local midnight",
// so these functions are trivially unit-testable.
const { toMinutes, toHHMM } = require('../utils/time');

const DEFAULT_STEP_MIN = 30;

/** Half-open interval overlap: [aStart, aEnd) intersects [bStart, bEnd). */
const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && aEnd > bStart;

/**
 * A staff member as seen by the calculator:
 * @typedef {object} StaffDay
 * @property {number} id
 * @property {boolean} [isOff]  Staff member has a day off (or the whole business is closed) on this date.
 * @property {Array<{startMin:number,endMin:number}>} [busy]  Their non-cancelled appointments that day.
 */

/** True when `member` can take [start, start + durationMin) given the business hours and their own day. */
function isStaffFree(hours, start, durationMin, member) {
  if (member.isOff) return false;
  const end = start + durationMin;
  if (hours.breakStart && hours.breakEnd && overlaps(start, end, toMinutes(hours.breakStart), toMinutes(hours.breakEnd))) {
    return false;
  }
  return !(member.busy || []).some((b) => overlaps(start, end, b.startMin, b.endMin));
}

/** Staff considered for a request: one specific member, or everyone when staffId is null ("Any Available"). */
const candidatesFor = (staff, staffId) => (staffId == null ? staff : staff.filter((s) => s.id === staffId));

/**
 * Returns the bookable start times ("HH:MM") for one day.
 *
 * @param {object|null} hours          Working hours of that weekday ({ startTime, endTime, breakStart, breakEnd } as "HH:MM"),
 *                                     or null when the business is closed.
 * @param {number} durationMin         Service duration in minutes.
 * @param {StaffDay[]} staff           Active staff members for that date.
 * @param {object} [options]
 * @param {number|null} [options.staffId=null]  Specific staff member; null = "Any Available" (a slot is offered when at least one member is free).
 * @param {number} [options.stepMin=30]         Grid interval between candidate start times.
 * @param {number} [options.earliestMin=0]      Slots starting before this minute are dropped (used for "today").
 */
function calculateSlots(hours, durationMin, staff = [], { staffId = null, stepMin = DEFAULT_STEP_MIN, earliestMin = 0 } = {}) {
  if (!hours || !Number.isInteger(durationMin) || durationMin <= 0) return [];

  const open = toMinutes(hours.startTime);
  const close = toMinutes(hours.endTime);
  const candidates = candidatesFor(staff, staffId);

  const slots = [];
  for (let start = open; start + durationMin <= close; start += stepMin) {
    if (start < earliestMin) continue;
    if (candidates.some((member) => isStaffFree(hours, start, durationMin, member))) slots.push(toHHMM(start));
  }
  return slots;
}

/**
 * Ids of the staff members who can take the given start time, in the order they were supplied.
 * Used by the booking transaction to auto-assign "Any Available" or to validate a specific choice.
 */
function freeStaffIds(hours, startMin, durationMin, staff, staffId = null) {
  if (!hours || startMin < toMinutes(hours.startTime) || startMin + durationMin > toMinutes(hours.endTime)) return [];
  return candidatesFor(staff, staffId)
    .filter((member) => isStaffFree(hours, startMin, durationMin, member))
    .map((member) => member.id);
}

module.exports = { calculateSlots, freeStaffIds, overlaps, DEFAULT_STEP_MIN };
