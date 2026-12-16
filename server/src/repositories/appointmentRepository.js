const { query } = require('../config/db');
const { APP_TIME_ZONE } = require('../utils/time');

// Cancelled appointments never block a slot.
const ACTIVE = "status <> 'cancelled'";

const run = (db, text, params) => (db ? db.query(text, params) : query(text, params));

// Wall-clock helpers evaluated in the app time zone (the zone is a constant, never user input).
const local = (column) => `(${column} AT TIME ZONE '${APP_TIME_ZONE}')`;

const DETAIL_SELECT = `
  SELECT a.id, a.status, a.client_name, a.client_phone, a.start_at, a.end_at, a.notes, a.business_notes, a.price_snapshot,
         to_char(${local('a.start_at')}, 'YYYY-MM-DD') AS date,
         to_char(${local('a.start_at')}, 'HH24:MI') AS start_time,
         to_char(${local('a.end_at')}, 'HH24:MI') AS end_time,
         sv.id AS service_id, sv.title AS service_title, sv.duration_min AS service_duration,
         st.id AS staff_id, st.name AS staff_name, st.title AS staff_title
  FROM appointments a
  JOIN services sv ON sv.id = a.service_id AND sv.business_id = a.business_id
  JOIN staff st ON st.id = a.staff_id AND st.business_id = a.business_id`;

const toDetail = (r) => ({
  id: r.id,
  status: r.status,
  date: r.date,
  startTime: r.start_time,
  endTime: r.end_time,
  startAt: r.start_at,
  endAt: r.end_at,
  clientName: r.client_name,
  clientPhone: r.client_phone,
  notes: r.notes,
  businessNotes: r.business_notes,
  priceSnapshot: Number(r.price_snapshot),
  service: { id: r.service_id, title: r.service_title, durationMin: r.service_duration },
  staff: { id: r.staff_id, name: r.staff_name, title: r.staff_title },
});

/** Active appointments (with their staff member) that intersect [from, to). */
async function listActiveBetween(businessId, from, to) {
  const { rows } = await query(
    `SELECT staff_id, start_at, end_at FROM appointments
     WHERE business_id = $1 AND ${ACTIVE} AND start_at < $3 AND end_at > $2
     ORDER BY start_at`,
    [businessId, from, to]
  );
  return rows.map((r) => ({ staffId: r.staff_id, startAt: r.start_at, endAt: r.end_at }));
}

/**
 * Ids of staff members who already have an active appointment overlapping [startAt, endAt).
 * Runs on the transaction client, after the business row lock is held.
 */
async function listBusyStaffIds(client, businessId, startAt, endAt) {
  const { rows } = await client.query(
    `SELECT DISTINCT staff_id FROM appointments
     WHERE business_id = $1 AND ${ACTIVE} AND start_at < $3 AND end_at > $2`,
    [businessId, startAt, endAt]
  );
  return new Set(rows.map((r) => r.staff_id));
}

/** True when `staffId` has another active appointment overlapping [startAt, endAt) (appointment `exceptId` is ignored). */
async function hasStaffConflict(client, businessId, staffId, startAt, endAt, exceptId) {
  const { rows } = await client.query(
    `SELECT 1 FROM appointments
     WHERE business_id = $1 AND staff_id = $2 AND id <> $5 AND ${ACTIVE} AND start_at < $4 AND end_at > $3
     LIMIT 1`,
    [businessId, staffId, startAt, endAt, exceptId]
  );
  return rows.length > 0;
}

/** Inserts a booking; the service price is frozen into price_snapshot. */
async function insert(client, businessId, { serviceId, staffId, customerId = null, clientName, clientPhone, startAt, endAt, notes, priceSnapshot }) {
  const { rows } = await client.query(
    `INSERT INTO appointments (business_id, service_id, staff_id, customer_id, client_name, client_phone, start_at, end_at, status, notes, price_snapshot)
     VALUES ($1, $2, $3, $10, $4, $5, $6, $7, 'confirmed', $8, $9)
     RETURNING id, client_name, client_phone, start_at, end_at, status, notes, price_snapshot`,
    [businessId, serviceId, staffId, clientName, clientPhone, startAt, endAt, notes, priceSnapshot, customerId]
  );
  return rows[0];
}

/** Appointments starting in [from, to) with service/staff details. Optional staff and status filters. */
async function listDetailed(businessId, { from, to, staffId, status }) {
  const params = [businessId, from, to];
  let where = 'a.business_id = $1 AND a.start_at >= $2 AND a.start_at < $3';
  if (staffId) where += ` AND a.staff_id = $${params.push(staffId)}`;
  if (status) where += ` AND a.status = $${params.push(status)}`;
  const { rows } = await query(`${DETAIL_SELECT} WHERE ${where} ORDER BY a.start_at, a.id`, params);
  return rows.map(toDetail);
}

/** Status counts for [from, to), optionally for one staff member. */
async function statusCounts(businessId, { from, to, staffId }) {
  const params = [businessId, from, to];
  let where = 'business_id = $1 AND start_at >= $2 AND start_at < $3';
  if (staffId) where += ` AND staff_id = $${params.push(staffId)}`;
  const { rows } = await query(
    `SELECT COUNT(*) FILTER (WHERE status <> 'cancelled') AS total,
            COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled,
            COUNT(*) FILTER (WHERE status = 'completed') AS completed,
            COUNT(*) FILTER (WHERE status = 'no_show') AS no_show
     FROM appointments WHERE ${where}`,
    params
  );
  const r = rows[0];
  return { total: Number(r.total), cancelled: Number(r.cancelled), completed: Number(r.completed), noShow: Number(r.no_show) };
}

async function findDetailed(db, businessId, id) {
  const { rows } = await run(db, `${DETAIL_SELECT} WHERE a.id = $2 AND a.business_id = $1`, [businessId, id]);
  return rows[0] ? toDetail(rows[0]) : null;
}

/** Locks one appointment row inside a transaction; null when it does not belong to the business. */
async function lockById(client, businessId, id) {
  const { rows } = await client.query(
    'SELECT id, staff_id, customer_id, status, start_at, end_at FROM appointments WHERE id = $2 AND business_id = $1 FOR UPDATE',
    [businessId, id]
  );
  const r = rows[0];
  return r ? { id: r.id, staffId: r.staff_id, customerId: r.customer_id, status: r.status, startAt: r.start_at, endAt: r.end_at } : null;
}

async function updateStatus(client, businessId, id, status) {
  await client.query('UPDATE appointments SET status = $3 WHERE id = $2 AND business_id = $1', [businessId, id, status]);
}

async function updateBusinessNotes(businessId, id, businessNotes) {
  const { rowCount } = await query('UPDATE appointments SET business_notes = $3 WHERE id = $2 AND business_id = $1', [
    businessId,
    id,
    businessNotes,
  ]);
  return rowCount > 0;
}

/** All appointments of one client (matched by normalised phone) at this business, newest first. */
async function listByPhone(businessId, phone) {
  const { rows } = await query(
    `${DETAIL_SELECT} WHERE a.business_id = $1 AND a.client_phone = $2 ORDER BY a.start_at DESC, a.id DESC`,
    [businessId, phone]
  );
  return rows.map(toDetail);
}

const escapeLike = (text) => text.replace(/[\\%_]/g, (ch) => `\\${ch}`);

/** Unique clients grouped by phone number, most recently seen first. `search` matches name or phone digits. */
async function listCustomers(businessId, { name, phoneDigits }) {
  const params = [businessId];
  let filter = '';
  if (name) {
    const clauses = [`client_name ILIKE $${params.push(`%${escapeLike(name)}%`)}`];
    if (phoneDigits) clauses.push(`client_phone LIKE $${params.push(`%${phoneDigits}%`)}`);
    filter = `AND (${clauses.join(' OR ')})`;
  }
  const { rows } = await query(
    `SELECT client_phone AS phone,
            (array_agg(client_name ORDER BY start_at DESC))[1] AS name,
            COUNT(*) AS total,
            COUNT(*) FILTER (WHERE status = 'completed') AS completed,
            COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled,
            COUNT(*) FILTER (WHERE status = 'no_show') AS no_show,
            COALESCE(SUM(price_snapshot) FILTER (WHERE status = 'completed'), 0) AS total_spent,
            MAX(start_at) FILTER (WHERE status = 'completed') AS last_visit,
            MIN(start_at) FILTER (WHERE status = 'confirmed' AND start_at >= NOW()) AS next_booking
     FROM appointments
     WHERE business_id = $1 ${filter}
     GROUP BY client_phone
     ORDER BY MAX(start_at) DESC, client_phone`,
    params
  );
  return rows.map((r) => ({
    phone: r.phone,
    name: r.name,
    totalAppointments: Number(r.total),
    completedCount: Number(r.completed),
    cancelledCount: Number(r.cancelled),
    noShowCount: Number(r.no_show),
    totalSpent: Number(r.total_spent),
    lastVisit: r.last_visit,
    nextBooking: r.next_booking,
  }));
}

/** Dashboard counters computed in the app time zone. */
async function dashboardStats(businessId) {
  const { rows } = await query(
    `SELECT COUNT(*) FILTER (WHERE status <> 'cancelled'
                              AND ${local('start_at')}::date = (NOW() AT TIME ZONE '${APP_TIME_ZONE}')::date) AS today_count,
            COUNT(*) FILTER (WHERE status = 'confirmed' AND start_at >= NOW()) AS upcoming_count,
            COALESCE(SUM(price_snapshot) FILTER (WHERE status = 'completed'
                              AND date_trunc('month', ${local('start_at')}) = date_trunc('month', NOW() AT TIME ZONE '${APP_TIME_ZONE}')), 0) AS month_revenue
     FROM appointments WHERE business_id = $1`,
    [businessId]
  );
  const r = rows[0];
  return { todayCount: Number(r.today_count), upcomingCount: Number(r.upcoming_count), monthRevenue: Number(r.month_revenue) };
}

/** Next confirmed appointments from now on. */
async function listUpcoming(businessId, limit) {
  const { rows } = await query(
    `${DETAIL_SELECT} WHERE a.business_id = $1 AND a.status = 'confirmed' AND a.start_at >= NOW() ORDER BY a.start_at, a.id LIMIT $2`,
    [businessId, limit]
  );
  return rows.map(toDetail);
}

// ---------- Customer portal: every query is scoped by customer_id ----------

const CUSTOMER_SELECT = `
  SELECT a.id, a.status, a.start_at, a.end_at, a.notes, a.price_snapshot,
         to_char(${local('a.start_at')}, 'YYYY-MM-DD') AS date,
         to_char(${local('a.start_at')}, 'HH24:MI') AS start_time,
         to_char(${local('a.end_at')}, 'HH24:MI') AS end_time,
         b.id AS business_id, b.name AS business_name, b.slug AS business_slug, b.address AS business_address,
         b.phone AS business_phone, b.cover_image_url, b.accent_color,
         sv.id AS service_id, sv.title AS service_title, sv.duration_min AS service_duration,
         st.id AS staff_id, st.name AS staff_name, st.title AS staff_title,
         EXISTS (SELECT 1 FROM reviews r WHERE r.appointment_id = a.id) AS has_review
  FROM appointments a
  JOIN businesses b ON b.id = a.business_id
  JOIN services sv ON sv.id = a.service_id AND sv.business_id = a.business_id
  JOIN staff st ON st.id = a.staff_id AND st.business_id = a.business_id`;

const toCustomerView = (r) => ({
  id: r.id,
  status: r.status,
  date: r.date,
  startTime: r.start_time,
  endTime: r.end_time,
  startAt: r.start_at,
  endAt: r.end_at,
  notes: r.notes,
  priceSnapshot: Number(r.price_snapshot),
  hasReview: r.has_review,
  business: {
    id: r.business_id,
    name: r.business_name,
    slug: r.business_slug,
    address: r.business_address,
    phone: r.business_phone,
    coverImageUrl: r.cover_image_url,
    accentColor: r.accent_color,
  },
  service: { id: r.service_id, title: r.service_title, durationMin: r.service_duration },
  staff: { id: r.staff_id, name: r.staff_name, title: r.staff_title },
});

/** Minimal view for the review rules: only the customer's own appointment is returned. */
async function findReviewTarget(customerId, id) {
  const { rows } = await query('SELECT id, business_id, status FROM appointments WHERE id = $2 AND customer_id = $1', [customerId, id]);
  return rows[0] ? { id: rows[0].id, businessId: rows[0].business_id, status: rows[0].status } : null;
}

async function listForCustomer(customerId) {
  const { rows } = await query(`${CUSTOMER_SELECT} WHERE a.customer_id = $1 ORDER BY a.start_at DESC, a.id DESC`, [customerId]);
  return rows.map(toCustomerView);
}

async function findForCustomer(customerId, id) {
  const { rows } = await query(`${CUSTOMER_SELECT} WHERE a.id = $2 AND a.customer_id = $1`, [customerId, id]);
  return rows[0] ? toCustomerView(rows[0]) : null;
}

/** Locks one of the customer's own appointments inside a transaction; null when it is not theirs. */
async function lockForCustomer(client, customerId, id) {
  const { rows } = await client.query(
    `SELECT a.id, a.business_id, a.staff_id, a.status, a.start_at, a.end_at, sv.duration_min
     FROM appointments a JOIN services sv ON sv.id = a.service_id
     WHERE a.id = $2 AND a.customer_id = $1 FOR UPDATE OF a`,
    [customerId, id]
  );
  const r = rows[0];
  return r
    ? { id: r.id, businessId: r.business_id, staffId: r.staff_id, status: r.status, startAt: r.start_at, endAt: r.end_at, durationMin: r.duration_min }
    : null;
}

/** Plain (non-locking) read used to learn which business to lock first. */
async function findBusinessIdForCustomer(customerId, id) {
  const { rows } = await query('SELECT business_id FROM appointments WHERE id = $2 AND customer_id = $1', [customerId, id]);
  return rows[0] ? rows[0].business_id : null;
}

async function setStatusForCustomer(client, customerId, id, status) {
  await client.query('UPDATE appointments SET status = $3 WHERE id = $2 AND customer_id = $1', [customerId, id, status]);
}

async function reschedule(client, customerId, id, { staffId, startAt, endAt }) {
  await client.query('UPDATE appointments SET staff_id = $3, start_at = $4, end_at = $5 WHERE id = $2 AND customer_id = $1', [
    customerId,
    id,
    staffId,
    startAt,
    endAt,
  ]);
}

module.exports = {
  findReviewTarget,
  listForCustomer,
  findForCustomer,
  lockForCustomer,
  findBusinessIdForCustomer,
  setStatusForCustomer,
  reschedule,
  listActiveBetween,
  listBusyStaffIds,
  hasStaffConflict,
  insert,
  listDetailed,
  statusCounts,
  findDetailed,
  lockById,
  updateStatus,
  updateBusinessNotes,
  listByPhone,
  listCustomers,
  dashboardStats,
  listUpcoming,
};
