// Mirrors the server rule (server/src/utils/phone.js): TR mobile only, 05XXXXXXXXX or +905XXXXXXXXX.
const MOBILE_RE = /^(?:\+90|0)(5\d{9})$/;

import i18n from '../i18n';

/** Localised validation message (a function so it follows the active language). */
export const phoneError = () => i18n.t('errors.phone');

/** Returns "+905XXXXXXXXX" or null when invalid. */
export function normalizeMobile(input) {
  const match = MOBILE_RE.exec(String(input || '').replace(/[\s\-()]/g, ''));
  return match ? `+90${match[1]}` : null;
}

/** "+905321234567" -> "+90 532 123 45 67" for display. */
export function formatMobile(e164) {
  const m = /^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(e164 || '');
  return m ? `+90 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : e164;
}
