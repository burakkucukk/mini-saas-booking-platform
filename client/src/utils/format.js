import i18n, { currentLocale } from '../i18n';

const formatters = {};

/** Currency formatter for the active language (cached per locale + options). */
export function currencyFormatter(currency = 'TRY', maximumFractionDigits = 2) {
  const key = `${currentLocale()}|${currency}|${maximumFractionDigits}`;
  formatters[key] ||= new Intl.NumberFormat(currentLocale(), { style: 'currency', currency, maximumFractionDigits });
  return formatters[key];
}

export const formatPrice = (value) => currencyFormatter('TRY', 2).format(value);

export function formatDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const hour = i18n.t('time.hourShort');
  const minute = i18n.t('time.minuteShort');
  if (!h) return `${m} ${minute}`;
  return m ? `${h} ${hour} ${m} ${minute}` : `${h} ${hour}`;
}

const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** Localised weekday name for day_of_week (0 = Sunday ... 6 = Saturday). */
export const dayName = (dow) => i18n.t(`days.${DAY_KEYS[dow]}`);

/** Monday-first order for display (day_of_week stays 0 = Sunday ... 6 = Saturday). */
export const DISPLAY_DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const bookingUrl = (slug) => `${window.location.origin}/book/${slug}`;

const TITLE_RE = /^(dr|prof|mr|ms|mrs)\.?$/i;

/** First name for greetings; keeps a leading title so "Dr. Emma Collins" becomes "Dr. Emma", not "Dr.". */
export function greetingName(fullName = '') {
  const [first = '', second] = fullName.trim().split(/\s+/);
  if (second && TITLE_RE.test(first)) return `${first.replace(/\.$/, '')}. ${second}`;
  return first;
}
