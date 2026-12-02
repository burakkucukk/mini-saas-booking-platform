const { query } = require('../config/db');

const toNotification = (r) => ({
  id: r.id,
  type: r.type,
  title: r.title,
  message: r.message,
  link: r.link,
  isRead: r.is_read,
  createdAt: r.created_at,
});

const COLUMNS = 'id, type, title, message, link, is_read, created_at';

async function insert({ userId, type, title, message, link }) {
  const { rows } = await query(
    `INSERT INTO notifications (user_id, type, title, message, link) VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
    [userId, type, title, message, link || null]
  );
  return toNotification(rows[0]);
}

/** Latest notifications of one user (user id always comes from the JWT). */
async function listForUser(userId, { limit, unreadOnly }) {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM notifications
     WHERE user_id = $1 AND ($3::boolean = false OR is_read = false)
     ORDER BY created_at DESC, id DESC LIMIT $2`,
    [userId, limit, unreadOnly]
  );
  return rows.map(toNotification);
}

async function countUnread(userId) {
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND is_read = false', [userId]);
  return rows[0].n;
}

/** Returns the updated notification, or null when it does not belong to the user. */
async function markRead(userId, id) {
  const { rows } = await query(`UPDATE notifications SET is_read = true WHERE id = $2 AND user_id = $1 RETURNING ${COLUMNS}`, [userId, id]);
  return rows[0] ? toNotification(rows[0]) : null;
}

async function markAllRead(userId) {
  const { rowCount } = await query('UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false', [userId]);
  return rowCount;
}

async function remove(userId, id) {
  const { rowCount } = await query('DELETE FROM notifications WHERE id = $2 AND user_id = $1', [userId, id]);
  return rowCount > 0;
}

/** Everything needed to word the notifications about one appointment. */
async function findAppointmentContext(appointmentId) {
  const { rows } = await query(
    `SELECT a.id, a.customer_id, a.client_name, a.start_at,
            b.name AS business_name, b.slug AS business_slug, b.owner_id,
            sv.title AS service_title
     FROM appointments a
     JOIN businesses b ON b.id = a.business_id
     JOIN services sv ON sv.id = a.service_id
     WHERE a.id = $1`,
    [appointmentId]
  );
  const r = rows[0];
  return r
    ? {
        id: r.id,
        customerId: r.customer_id,
        clientName: r.client_name,
        startAt: r.start_at,
        businessName: r.business_name,
        businessSlug: r.business_slug,
        ownerId: r.owner_id,
        serviceTitle: r.service_title,
      }
    : null;
}

/** Everything needed to word the notifications about one review. */
async function findReviewContext(reviewId) {
  const { rows } = await query(
    `SELECT r.id, r.rating, r.customer_id, u.name AS customer_name,
            b.name AS business_name, b.slug AS business_slug, b.owner_id
     FROM reviews r
     JOIN users u ON u.id = r.customer_id
     JOIN businesses b ON b.id = r.business_id
     WHERE r.id = $1`,
    [reviewId]
  );
  const r = rows[0];
  return r
    ? {
        id: r.id,
        rating: r.rating,
        customerId: r.customer_id,
        customerName: r.customer_name,
        businessName: r.business_name,
        businessSlug: r.business_slug,
        ownerId: r.owner_id,
      }
    : null;
}

module.exports = { insert, listForUser, countUnread, markRead, markAllRead, remove, findAppointmentContext, findReviewContext };
