// Strict Turkish mobile number handling. Accepts 05XXXXXXXXX or +905XXXXXXXXX (spaces, dashes, parentheses ignored).
const MOBILE_RE = /^(?:\+90|0)(5\d{9})$/;

const PHONE_ERROR = 'Enter a valid Turkish mobile number, e.g. 0532 123 45 67 or +90 532 123 45 67.';

/** Returns the canonical "+905XXXXXXXXX" form, or null when the input is not a valid TR mobile number. */
function normalizeMobile(input) {
  if (typeof input !== 'string') return null;
  const match = MOBILE_RE.exec(input.replace(/[\s\-()]/g, ''));
  return match ? `+90${match[1]}` : null;
}

module.exports = { normalizeMobile, PHONE_ERROR };
