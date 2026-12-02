const { query } = require('../config/db');

const REVIEW_SELECT = `
  SELECT r.id, r.rating, r.comment, r.owner_reply, r.owner_replied_at, r.created_at,
         u.name AS customer_name, u.avatar_url, sv.title AS service_title
  FROM reviews r
  JOIN users u ON u.id = r.customer_id
  JOIN appointments a ON a.id = r.appointment_id
  JOIN services sv ON sv.id = a.service_id`;

const toReview = (r) => ({
  id: r.id,
  rating: r.rating,
  comment: r.comment,
  ownerReply: r.owner_reply,
  ownerRepliedAt: r.owner_replied_at,
  createdAt: r.created_at,
  customerName: r.customer_name,
  avatarUrl: r.avatar_url,
  serviceTitle: r.service_title,
  verified: true, // a review can only exist for a completed appointment of that customer
});

async function insert({ businessId, appointmentId, customerId, rating, comment }) {
  const { rows } = await query(
    'INSERT INTO reviews (business_id, appointment_id, customer_id, rating, comment) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [businessId, appointmentId, customerId, rating, comment]
  );
  return rows[0].id;
}

async function existsForAppointment(appointmentId) {
  const { rows } = await query('SELECT 1 FROM reviews WHERE appointment_id = $1', [appointmentId]);
  return rows.length > 0;
}

async function findForBusiness(businessId, id) {
  const { rows } = await query(`${REVIEW_SELECT} WHERE r.id = $2 AND r.business_id = $1`, [businessId, id]);
  return rows[0] ? toReview(rows[0]) : null;
}

async function listForBusiness(businessId) {
  const { rows } = await query(`${REVIEW_SELECT} WHERE r.business_id = $1 ORDER BY r.created_at DESC, r.id DESC`, [businessId]);
  return rows.map(toReview);
}

/** Average, total and 1..5 star distribution for one business. */
async function summaryForBusiness(businessId) {
  const { rows } = await query('SELECT rating, COUNT(*)::int AS n FROM reviews WHERE business_id = $1 GROUP BY rating', [businessId]);
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let total = 0;
  let sum = 0;
  for (const r of rows) {
    distribution[r.rating] = r.n;
    total += r.n;
    sum += r.rating * r.n;
  }
  return { avgRating: total ? Math.round((sum / total) * 10) / 10 : null, reviewCount: total, distribution };
}

async function setReply(businessId, id, reply) {
  const { rowCount } = await query('UPDATE reviews SET owner_reply = $3, owner_replied_at = NOW() WHERE id = $2 AND business_id = $1', [
    businessId,
    id,
    reply,
  ]);
  return rowCount > 0;
}

module.exports = { insert, existsForAppointment, findForBusiness, listForBusiness, summaryForBusiness, setReply };
