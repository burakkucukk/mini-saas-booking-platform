const AppError = require('../utils/AppError');
const { APP_TIME_ZONE } = require('../utils/time');
const notificationRepo = require('../repositories/notificationRepository');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

const OWNER_APPOINTMENTS_LINK = '/dashboard/appointments';
const CUSTOMER_APPOINTMENTS_LINK = '/my-appointments';

/** "Mon, Dec 8 at 10:00" in the business time zone. */
function formatWhen(date) {
  const d = new Date(date);
  const day = d.toLocaleDateString('en-US', { timeZone: APP_TIME_ZONE, weekday: 'short', month: 'short', day: 'numeric' });
  const time = d.toLocaleTimeString('en-GB', { timeZone: APP_TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false });
  return `${day} at ${time}`;
}

/**
 * Fail-safe: a notification problem must never break the booking / review action that triggered it,
 * so every error is caught and logged here instead of being rethrown.
 */
async function createNotification({ userId, type, title, message, link }) {
  try {
    if (!userId) return null;
    return await notificationRepo.insert({ userId, type, title, message, link });
  } catch (err) {
    console.error('Failed to create notification:', err.message);
    return null;
  }
}

/** Wraps an event hook so neither the context lookup nor the wording can throw into the caller. */
async function safely(hook) {
  try {
    await hook();
  } catch (err) {
    console.error('Notification hook failed:', err.message);
  }
}

/** New booking: tells the owner, and the customer when the booking is linked to an account. */
const notifyBookingCreated = (appointmentId, { walkIn = false } = {}) =>
  safely(async () => {
    const a = await notificationRepo.findAppointmentContext(appointmentId);
    if (!a) return;
    await createNotification({
      userId: a.ownerId,
      type: 'booking_created',
      title: walkIn ? 'Walk-in booking added' : 'New booking',
      message: walkIn
        ? `Walk-in: ${a.clientName} was booked for ${a.serviceTitle} on ${formatWhen(a.startAt)}`
        : `New booking: ${a.clientName} booked ${a.serviceTitle} for ${formatWhen(a.startAt)}`,
      link: OWNER_APPOINTMENTS_LINK,
    });
    if (a.customerId) {
      await createNotification({
        userId: a.customerId,
        type: 'booking_created',
        title: 'Booking confirmed',
        message: `Booking confirmed at ${a.businessName}: ${a.serviceTitle} on ${formatWhen(a.startAt)}`,
        link: CUSTOMER_APPOINTMENTS_LINK,
      });
    }
  });

const notifyCustomerCancelled = (appointmentId) =>
  safely(async () => {
    const a = await notificationRepo.findAppointmentContext(appointmentId);
    if (!a) return;
    await createNotification({
      userId: a.ownerId,
      type: 'booking_cancelled',
      title: 'Booking cancelled',
      message: `${a.clientName} cancelled their ${a.serviceTitle} booking (${formatWhen(a.startAt)})`,
      link: OWNER_APPOINTMENTS_LINK,
    });
  });

/** Called after the move, so the appointment's start time is already the new one. */
const notifyCustomerRescheduled = (appointmentId) =>
  safely(async () => {
    const a = await notificationRepo.findAppointmentContext(appointmentId);
    if (!a) return;
    await createNotification({
      userId: a.ownerId,
      type: 'booking_rescheduled',
      title: 'Booking rescheduled',
      message: `${a.clientName} rescheduled ${a.serviceTitle} to ${formatWhen(a.startAt)}`,
      link: OWNER_APPOINTMENTS_LINK,
    });
  });

const STATUS_MESSAGES = {
  completed: (b) => ({ title: 'Visit completed', message: `Your visit at ${b} is complete — leave a verified review!` }),
  cancelled: (b) => ({ title: 'Appointment cancelled', message: `Your appointment at ${b} was cancelled` }),
  confirmed: (b) => ({ title: 'Appointment restored', message: `Your appointment at ${b} was restored` }),
};

/** Business changed a status: only appointments linked to a customer account notify (guests have no inbox). */
const notifyStatusChanged = (appointmentId, status) =>
  safely(async () => {
    const wording = STATUS_MESSAGES[status];
    if (!wording) return;
    const a = await notificationRepo.findAppointmentContext(appointmentId);
    if (!a || !a.customerId) return;
    await createNotification({
      userId: a.customerId,
      type: 'booking_status_changed',
      ...wording(a.businessName),
      link: status === 'completed' ? `${CUSTOMER_APPOINTMENTS_LINK}?tab=past` : CUSTOMER_APPOINTMENTS_LINK,
    });
  });

const notifyReviewReceived = (reviewId) =>
  safely(async () => {
    const r = await notificationRepo.findReviewContext(reviewId);
    if (!r) return;
    await createNotification({
      userId: r.ownerId,
      type: 'review_received',
      title: 'New review',
      message: `New ${r.rating}★ verified review from ${r.customerName}`,
      link: '/dashboard/reviews',
    });
  });

const notifyReviewReplied = (reviewId) =>
  safely(async () => {
    const r = await notificationRepo.findReviewContext(reviewId);
    if (!r) return;
    await createNotification({
      userId: r.customerId,
      type: 'review_replied',
      title: 'Review reply',
      message: `${r.businessName} replied to your review`,
      link: `/book/${r.businessSlug}#reviews`,
    });
  });

/** Latest notifications + total unread count of the signed-in user. */
async function list(userId, query) {
  const parsed = Number.parseInt(query.limit, 10);
  const limit = Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, MAX_LIMIT) : DEFAULT_LIMIT;
  const unreadOnly = query.unreadOnly === 'true';
  const [notifications, unreadCount] = await Promise.all([
    notificationRepo.listForUser(userId, { limit, unreadOnly }),
    notificationRepo.countUnread(userId),
  ]);
  return { notifications, unreadCount };
}

async function markRead(userId, id) {
  const notification = await notificationRepo.markRead(userId, id);
  if (!notification) throw AppError.notFound('Notification not found.');
  return { notification, unreadCount: await notificationRepo.countUnread(userId) };
}

async function markAllRead(userId) {
  const updated = await notificationRepo.markAllRead(userId);
  return { updated, unreadCount: 0 };
}

async function remove(userId, id) {
  if (!(await notificationRepo.remove(userId, id))) throw AppError.notFound('Notification not found.');
  return { deleted: true, unreadCount: await notificationRepo.countUnread(userId) };
}

module.exports = {
  createNotification,
  notifyBookingCreated,
  notifyCustomerCancelled,
  notifyCustomerRescheduled,
  notifyStatusChanged,
  notifyReviewReceived,
  notifyReviewReplied,
  list,
  markRead,
  markAllRead,
  remove,
};
