// Calendar-date helpers. Dates travel as "YYYY-MM-DD" strings in the business time zone (Europe/Istanbul);
// arithmetic goes through UTC so the browser's own time zone never shifts a day.
import i18n, { currentLocale } from '../i18n';

export const APP_TIME_ZONE = 'Europe/Istanbul';

const MS_PER_DAY = 86400000;
const toUtc = (str) => {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const fromUtc = (date) => date.toISOString().slice(0, 10);

export const todayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: APP_TIME_ZONE });

/** Current wall-clock minutes since midnight in Istanbul. */
export function nowMinutes() {
  const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: APP_TIME_ZONE, hour12: false, hour: '2-digit', minute: '2-digit' }).split(':');
  return Number(h) * 60 + Number(m);
}

export const addDays = (str, n) => fromUtc(new Date(toUtc(str).getTime() + n * MS_PER_DAY));

/** Monday of the week containing `str`. */
export function startOfWeek(str) {
  const dow = toUtc(str).getUTCDay(); // 0 = Sunday
  return addDays(str, -((dow + 6) % 7));
}

export const startOfMonth = (str) => `${str.slice(0, 7)}-01`;

export function endOfMonth(str) {
  const d = toUtc(startOfMonth(str));
  return fromUtc(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
}

export function addMonths(str, n) {
  const d = toUtc(startOfMonth(str));
  return fromUtc(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)));
}

/** Weeks (arrays of 7 date strings, Monday first) covering the month of `str`. */
export function monthWeeks(str) {
  const first = startOfWeek(startOfMonth(str));
  const last = endOfMonth(str);
  const weeks = [];
  for (let day = first; day <= last; day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
  }
  return weeks;
}

const fmt = (str, options) => new Intl.DateTimeFormat(currentLocale(), { timeZone: 'UTC', ...options }).format(toUtc(str));

export const formatWeekday = (str, style = 'short') => fmt(str, { weekday: style });
export const formatDayNumber = (str) => String(Number(str.slice(8)));
export const formatDateLong = (str) => fmt(str, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
export const formatDateShort = (str) => fmt(str, { month: 'short', day: 'numeric' });
export const formatMonthYear = (str) => fmt(str, { month: 'long', year: 'numeric' });

/** Title for the calendar toolbar, per view. */
export function periodLabel(view, date) {
  if (view === 'day') return formatDateLong(date);
  if (view === 'month') return formatMonthYear(date);
  const start = startOfWeek(date);
  const end = addDays(start, 6);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  const range = `${formatDateShort(start)} – ${sameMonth ? formatDayNumber(end) : formatDateShort(end)}`;
  return currentLocale() === 'tr-TR' ? `${range} ${end.slice(0, 4)}` : `${range}, ${end.slice(0, 4)}`;
}

/** ISO timestamp -> "Mar 4, 2026 · 10:30 AM" in the business time zone. */
export function formatDateTime(iso) {
  const d = new Date(iso);
  const date = d.toLocaleDateString(currentLocale(), { timeZone: APP_TIME_ZONE, month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString(currentLocale(), { timeZone: APP_TIME_ZONE, hour: 'numeric', minute: '2-digit' });
  return `${date} · ${time}`;
}

export function formatDate(iso) {
  return new Date(iso).toLocaleDateString(currentLocale(), { timeZone: APP_TIME_ZONE, month: 'short', day: 'numeric', year: 'numeric' });
}

/** "14:30" -> "2:30 PM" in English, kept 24-hour ("14:30") in Turkish. */
export function formatClock(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  if (currentLocale() === 'tr-TR') return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Relative time for feeds: "Just now", "5m ago", "2h ago", "3d ago", then a short date. */
export function timeAgo(iso, now = Date.now()) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return i18n.t('time.justNow');
  if (minutes < 60) return i18n.t('time.minutesAgo', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return i18n.t('time.hoursAgo', { count: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return i18n.t('time.daysAgo', { count: days });
  return formatDate(iso);
}
