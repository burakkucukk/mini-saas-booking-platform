const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'TRY', maximumFractionDigits: 2 });

export const formatPrice = (value) => currency.format(value);

export function formatDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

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
