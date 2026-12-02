const AppError = require('../utils/AppError');
const { normalizeMobile } = require('../utils/phone');
const appointmentRepo = require('../repositories/appointmentRepository');

/** Unique clients of the business (grouped by normalised phone). `search` matches name or phone digits. */
async function list(businessId, search) {
  const term = typeof search === 'string' ? search.trim().slice(0, 100) : '';
  // "0532 1" / "+90 532 1" -> "5321": compare against the stored +905XXXXXXXXX form.
  const digits = term.replace(/\D/g, '').replace(/^(90|0)(?=\d)/, '');
  return { customers: await appointmentRepo.listCustomers(businessId, { name: term, phoneDigits: digits.length >= 3 ? digits : '' }) };
}

/** Full appointment history of one client at this business (404 when the client never booked here). */
async function history(businessId, rawPhone) {
  const phone = normalizeMobile(rawPhone);
  const appointments = phone ? await appointmentRepo.listByPhone(businessId, phone) : [];
  if (!appointments.length) throw AppError.notFound('Customer not found.');
  return { phone, appointments };
}

module.exports = { list, history };
