const { query } = require('../config/db');

// Cancelled appointments never block a slot.
const ACTIVE = "status <> 'cancelled'";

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

async function insert(client, businessId, { serviceId, staffId, clientName, clientPhone, startAt, endAt, notes }) {
  const { rows } = await client.query(
    `INSERT INTO appointments (business_id, service_id, staff_id, client_name, client_phone, start_at, end_at, status, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'confirmed', $8)
     RETURNING id, client_name, client_phone, start_at, end_at, status, notes`,
    [businessId, serviceId, staffId, clientName, clientPhone, startAt, endAt, notes]
  );
  return rows[0];
}

module.exports = { listActiveBetween, listBusyStaffIds, insert };
