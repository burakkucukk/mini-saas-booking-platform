// Pure slot calculation: no database, no clock, no time zone. Everything is "minutes since local midnight",
// so the function is trivially unit-testable (Phase 6).
const { toMinutes, toHHMM } = require('../utils/time');

const DEFAULT_STEP_MIN = 15;

/** Half-open interval overlap: [aStart, aEnd) intersects [bStart, bEnd). */
const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && aEnd > bStart;

/**
 * Returns the bookable start times ("HH:MM") for one day.
 *
 * @param {object|null} hours          Working hours of that weekday ({ startTime, endTime, breakStart, breakEnd } as "HH:MM"),
 *                                     or null when the business is closed.
 * @param {number} durationMin         Service duration in minutes.
 * @param {Array<{startMin:number,endMin:number}>} busy  Existing (non-cancelled) appointments, minutes since local midnight.
 * @param {object} [options]
 * @param {number} [options.stepMin=15]       Grid interval between candidate start times.
 * @param {number} [options.earliestMin=0]    Slots starting before this minute are dropped (used for "today").
 */
function calculateSlots(hours, durationMin, busy = [], { stepMin = DEFAULT_STEP_MIN, earliestMin = 0 } = {}) {
  if (!hours || !Number.isInteger(durationMin) || durationMin <= 0) return [];

  const open = toMinutes(hours.startTime);
  const close = toMinutes(hours.endTime);
  const hasBreak = Boolean(hours.breakStart && hours.breakEnd);
  const breakStart = hasBreak ? toMinutes(hours.breakStart) : null;
  const breakEnd = hasBreak ? toMinutes(hours.breakEnd) : null;

  const slots = [];
  for (let start = open; start + durationMin <= close; start += stepMin) {
    const end = start + durationMin;
    if (start < earliestMin) continue;
    if (hasBreak && overlaps(start, end, breakStart, breakEnd)) continue;
    if (busy.some((b) => overlaps(start, end, b.startMin, b.endMin))) continue;
    slots.push(toHHMM(start));
  }
  return slots;
}

module.exports = { calculateSlots, overlaps, DEFAULT_STEP_MIN };
