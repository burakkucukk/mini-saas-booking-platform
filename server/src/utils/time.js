// Time-zone helpers. The app runs in Europe/Istanbul; conversions are explicit instead of relying on process TZ.
const APP_TIME_ZONE = 'Europe/Istanbul';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** "HH:MM" -> minutes since midnight. */
const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** minutes since midnight -> "HH:MM". */
const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Parses "YYYY-MM-DD" and rejects impossible dates (e.g. 2026-02-31). Returns { y, m, d } or null. */
function parseDate(value) {
  const match = typeof value === 'string' ? DATE_RE.exec(value) : null;
  if (!match) return null;
  const [y, m, d] = match.slice(1).map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) return null;
  return { y, m, d };
}

/** 0 = Sunday ... 6 = Saturday for a calendar date (independent of any time zone). */
const dayOfWeek = ({ y, m, d }) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();

/** Offset (ms) of `timeZone` from UTC at the given instant. */
function zoneOffsetMs(instantMs, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(instantMs));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

/** Wall-clock time in `timeZone` ({ y, m, d } + minutes since local midnight) -> UTC Date. */
function zonedToUtc({ y, m, d }, minutes, timeZone = APP_TIME_ZONE) {
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  const first = guess - zoneOffsetMs(guess, timeZone);
  return new Date(guess - zoneOffsetMs(first, timeZone));
}

/** Current local date ("YYYY-MM-DD") and minutes since local midnight in `timeZone`. */
function nowInZone(now = new Date(), timeZone = APP_TIME_ZONE) {
  const local = new Date(now.getTime() + zoneOffsetMs(now.getTime(), timeZone));
  return {
    date: local.toISOString().slice(0, 10),
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
  };
}

module.exports = { APP_TIME_ZONE, TIME_RE, toMinutes, toHHMM, parseDate, dayOfWeek, zonedToUtc, nowInZone };
