const { query } = require('../config/db');

const toModel = (r) => ({
  id: r.id,
  date: r.blocked_date,
  staffId: r.staff_id,
  staffName: r.staff_name || null,
  reason: r.reason,
});

// DATE is cast to text so it stays a plain 'YYYY-MM-DD' string (no JS Date time-zone shifts).
const SELECT = `SELECT d.id, d.blocked_date::text AS blocked_date, d.staff_id, s.name AS staff_name, d.reason
                FROM blocked_dates d LEFT JOIN staff s ON s.id = d.staff_id`;

/** Days off from `fromDate` onwards, soonest first. */
async function listFrom(businessId, fromDate) {
  const { rows } = await query(
    `${SELECT} WHERE d.business_id = $1 AND d.blocked_date >= $2 ORDER BY d.blocked_date, d.id`,
    [businessId, fromDate]
  );
  return rows.map(toModel);
}

/** Entries that apply on one date: business-wide (staffId null) and per staff member. */
async function listForDate(businessId, date) {
  const { rows } = await query(
    'SELECT staff_id FROM blocked_dates WHERE business_id = $1 AND blocked_date = $2',
    [businessId, date]
  );
  return rows.map((r) => ({ staffId: r.staff_id }));
}

async function create(businessId, { date, staffId, reason }) {
  const { rows } = await query(
    `INSERT INTO blocked_dates (business_id, staff_id, blocked_date, reason) VALUES ($1, $2, $3, $4) RETURNING id`,
    [businessId, staffId, date, reason]
  );
  const { rows: full } = await query(`${SELECT} WHERE d.id = $1 AND d.business_id = $2`, [rows[0].id, businessId]);
  return toModel(full[0]);
}

async function remove(businessId, id) {
  const { rowCount } = await query('DELETE FROM blocked_dates WHERE id = $2 AND business_id = $1', [businessId, id]);
  return rowCount > 0;
}

module.exports = { listFrom, listForDate, create, remove };
