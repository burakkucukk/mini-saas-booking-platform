import i18n from '../i18n';

/** Helpers for the simulated checkout form. Nothing here is sent to the server except brand and last 4 digits. */

export const DEMO_CARD = { name: 'Demo Owner', number: '4242 4242 4242 4242', expiry: '12/28', cvc: '424' };

export function detectBrand(number) {
  const digits = number.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(digits)) return 'Mastercard';
  return null;
}

export const formatCardNumber = (value) => value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();

export function formatExpiry(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

/** Returns a { field: message } map; empty when the card looks valid. `now` is injectable for tests. */
export function validateCard({ name, number, expiry, cvc }, now = new Date()) {
  const errors = {};
  if (name.trim().length < 2) errors.name = i18n.t('checkout.errors.name');

  const digits = number.replace(/\D/g, '');
  if (digits.length !== 16) errors.number = i18n.t('checkout.errors.number');
  else if (!detectBrand(digits)) errors.number = i18n.t('checkout.errors.brand');

  const match = /^(\d{2})\/(\d{2})$/.exec(expiry);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > 12) errors.expiry = i18n.t('checkout.errors.expiryFormat');
  else {
    const month = Number(match[1]);
    const year = 2000 + Number(match[2]);
    if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) errors.expiry = i18n.t('checkout.errors.expired');
  }

  if (!/^\d{3,4}$/.test(cvc)) errors.cvc = i18n.t('checkout.errors.cvc');
  return errors;
}
