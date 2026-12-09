const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const appointmentRepo = require('../repositories/appointmentRepository');
const businessRepo = require('../repositories/businessRepository');
const reviewRepo = require('../repositories/reviewRepository');
const notificationService = require('./notificationService');

const UNIQUE_VIOLATION = '23505';
const MAX_COMMENT = 1000;

/** "Deniz Kaya" -> "Deniz K." — public reviews never show a full surname. */
function displayName(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || 'Customer';
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

/**
 * Verified review. The appointment must belong to the customer (404 otherwise, so ids cannot be probed),
 * be `completed` (403) and not be reviewed yet (409; UNIQUE(appointment_id) is the final guard against races).
 */
async function create(customerId, input) {
  const v = new Validator();
  const appointmentId = v.integer(input.appointmentId, 'appointmentId', { label: 'Appointment' });
  const rating = v.integer(input.rating, 'rating', { min: 1, max: 5, label: 'Rating' });
  const comment = typeof input.comment === 'string' ? input.comment.trim() : '';
  if (comment.length > MAX_COMMENT) v.fail('comment', `Comment must be at most ${MAX_COMMENT} characters.`);
  v.throwIfInvalid();

  const appointment = await appointmentRepo.findReviewTarget(customerId, appointmentId);
  if (!appointment) throw AppError.notFound('Appointment not found.');
  if (appointment.status !== 'completed') {
    throw new AppError(403, 'REVIEW_REQUIRES_COMPLETED', 'You can only review an appointment after it has been completed.');
  }
  const alreadyReviewed = () => AppError.conflict('You have already reviewed this appointment.', 'ALREADY_REVIEWED');
  if (await reviewRepo.existsForAppointment(appointmentId)) throw alreadyReviewed();

  try {
    const id = await reviewRepo.insert({ businessId: appointment.businessId, appointmentId, customerId, rating, comment: comment || null });
    await notificationService.notifyReviewReceived(id);
    return { review: await reviewRepo.findForBusiness(appointment.businessId, id) };
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) throw alreadyReviewed();
    throw err;
  }
}

/** Public: rating summary, star distribution and reviews of one business. */
async function listPublic(slug) {
  const business = await businessRepo.findBySlug(slug);
  if (!business) throw AppError.notFound('Business not found.');
  if (business.status === 'suspended') throw new AppError(403, 'BUSINESS_SUSPENDED', 'This business is currently unavailable.');
  const [summary, reviews] = await Promise.all([reviewRepo.summaryForBusiness(business.id), reviewRepo.listForBusiness(business.id)]);
  return {
    ...summary,
    reviews: reviews.map(({ customerName, ...r }) => ({ ...r, customerName: displayName(customerName) })),
  };
}

/** Owner: every review of their own business (business id comes from the JWT). */
async function listForOwner(businessId) {
  const [summary, reviews] = await Promise.all([reviewRepo.summaryForBusiness(businessId), reviewRepo.listForBusiness(businessId)]);
  return {
    summary: { ...summary, unansweredCount: reviews.filter((r) => !r.ownerReply).length },
    reviews: reviews.map(({ customerName, ...r }) => ({ ...r, customerName: displayName(customerName) })),
  };
}

/** Owner: write or edit the official reply. Reviews of other businesses answer 404. */
async function reply(businessId, rawId, input) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Review not found.');
  const v = new Validator();
  const text = v.string(input.reply, 'reply', { min: 1, max: MAX_COMMENT, label: 'Reply' });
  v.throwIfInvalid();

  if (!(await reviewRepo.setReply(businessId, id, text))) throw AppError.notFound('Review not found.');
  await notificationService.notifyReviewReplied(id);
  const { customerName, ...review } = await reviewRepo.findForBusiness(businessId, id);
  return { review: { ...review, customerName: displayName(customerName) } };
}

module.exports = { create, listPublic, listForOwner, reply };
