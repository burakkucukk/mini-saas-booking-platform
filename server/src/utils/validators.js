const AppError = require('./AppError');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Collects field errors and throws a single 400 with all of them. */
class Validator {
  constructor() {
    this.errors = {};
  }

  fail(field, message) {
    if (!this.errors[field]) this.errors[field] = message;
  }

  string(value, field, { min = 1, max = 255, label = field } = {}) {
    const v = typeof value === 'string' ? value.trim() : '';
    if (v.length < min) this.fail(field, min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`);
    else if (v.length > max) this.fail(field, `${label} must be at most ${max} characters.`);
    return v;
  }

  email(value, field = 'email') {
    const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
    if (!v) this.fail(field, 'Email is required.');
    else if (!EMAIL_RE.test(v) || v.length > 255) this.fail(field, 'Enter a valid email address.');
    return v;
  }

  password(value, field = 'password') {
    if (typeof value !== 'string' || value.length < 8) this.fail(field, 'Password must be at least 8 characters.');
    else if (value.length > 72) this.fail(field, 'Password must be at most 72 characters.');
    return value;
  }

  slug(value, field = 'slug') {
    const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
    if (!SLUG_RE.test(v) || v.length < 3 || v.length > 100) {
      this.fail(field, 'Slug must be 3-100 characters: lowercase letters, numbers and single hyphens.');
    }
    return v;
  }

  integer(value, field, { min = 1, max = 100000, label = field } = {}) {
    const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (!Number.isInteger(n) || n < min || n > max) {
      this.fail(field, `${label} must be a whole number between ${min} and ${max}.`);
    }
    return n;
  }

  money(value, field, { label = field } = {}) {
    const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 99999999) {
      this.fail(field, `${label} must be a non-negative number.`);
    }
    return Math.round(n * 100) / 100;
  }

  time(value, field) {
    if (typeof value !== 'string' || !TIME_RE.test(value)) this.fail(field, 'Time must be in HH:MM format.');
    return value;
  }

  throwIfInvalid() {
    if (Object.keys(this.errors).length) {
      throw AppError.badRequest('Please fix the highlighted fields.', this.errors);
    }
  }
}

/** Parses a positive integer route param or throws 404. */
function idParam(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw AppError.notFound();
  return n;
}

module.exports = { Validator, idParam };
