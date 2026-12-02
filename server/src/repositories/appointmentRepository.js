const { query } = require('../config/db');

// Cancelled appointments never block a slot.
const ACTIVE = "status <> 'cancelled'";

/** Active appointments that intersect [from, to). */
async function listActiveBetween(businessId, from, to) {
  const { rows } = await query(
    `SELECT start_at, end_at FROM appointments
     WHERE business_id = $1 AND ${ACTIVE} AND start_at < $3 AND end_at > $2
     ORDER BY start_at`,
    [businessId, from, to]
  );
  return rows.map((r) => ({ startAt: r.start_at, endAt: r.end_at }));
}

/** Overlap check used inside the booking transaction (runs on the transaction client). */
async function existsOverlap(client, businessId, startAt, endAt) {
  const { rowCount } = await client.query(
    `SELECT 1 FROM appointments
     WHERE business_id = $1 AND ${ACTIVE} AND start_at < $3 AND end_at > $2
     LIMIT 1`,
    [businessId, startAt, endAt]
  );
  return rowCount > 0;
}

async function insert(client, businessId, { serviceId, clientName, clientPhone, startAt, endAt, notes }) {
  const { rows } = await client.query(
    `INSERT INTO appointments (business_id, service_id, client_name, client_phone, start_at, end_at, status, notes)
     VALUES ($1, $2, $3, $4, $5, $6, 'confirmed', $7)
     RETURNING id, client_name, client_phone, start_at, end_at, status, notes`,
    [businessId, serviceId, clientName, clientPhone, startAt, endAt, notes]
  );
  return rows[0];
}

module.exports = { listActiveBetween, existsOverlap, insert };
