const { query } = require('../config/db');

const COLUMNS = 'id, name, title, is_active';

const toModel = (r) => ({ id: r.id, name: r.name, title: r.title, isActive: r.is_active });

// Every function requires businessId: tenant isolation is enforced in SQL.

async function listByBusiness(businessId) {
  const { rows } = await query(
    `SELECT s.id, s.name, s.title, s.is_active,
            (SELECT COUNT(*) FROM appointments a
              WHERE a.staff_id = s.id AND a.business_id = s.business_id
                AND a.status = 'confirmed' AND a.start_at >= NOW()) AS upcoming_count
     FROM staff s WHERE s.business_id = $1 ORDER BY s.is_active DESC, s.id`,
    [businessId]
  );
  return rows.map((r) => ({ ...toModel(r), upcomingAppointments: Number(r.upcoming_count) }));
}

async function listActive(businessId) {
  const { rows } = await query(`SELECT ${COLUMNS} FROM staff WHERE business_id = $1 AND is_active ORDER BY id`, [businessId]);
  return rows.map(toModel);
}

async function countActive(businessId) {
  const { rows } = await query('SELECT COUNT(*) AS n FROM staff WHERE business_id = $1 AND is_active', [businessId]);
  return Number(rows[0].n);
}

async function findById(businessId, id) {
  const { rows } = await query(`SELECT ${COLUMNS} FROM staff WHERE id = $2 AND business_id = $1`, [businessId, id]);
  return rows[0] ? toModel(rows[0]) : null;
}

/** Inserts a staff member. `db` may be a transaction client (used by registration). */
async function create(db, businessId, { name, title, isActive = true }) {
  const { rows } = await db.query(
    `INSERT INTO staff (business_id, name, title, is_active) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [businessId, name, title, isActive]
  );
  return toModel(rows[0]);
}

async function update(businessId, id, { name, title, isActive }) {
  const { rows } = await query(
    `UPDATE staff SET name = $3, title = $4, is_active = $5
     WHERE id = $2 AND business_id = $1 RETURNING ${COLUMNS}`,
    [businessId, id, name, title, isActive]
  );
  return rows[0] ? toModel(rows[0]) : null;
}

async function remove(businessId, id) {
  const { rowCount } = await query('DELETE FROM staff WHERE id = $2 AND business_id = $1', [businessId, id]);
  return rowCount > 0;
}

async function deactivate(businessId, id) {
  const { rows } = await query(
    `UPDATE staff SET is_active = false WHERE id = $2 AND business_id = $1 RETURNING ${COLUMNS}`,
    [businessId, id]
  );
  return rows[0] ? toModel(rows[0]) : null;
}

/** Active staff members other than `exceptId` (guards against removing the last one). */
async function countActiveExcept(businessId, exceptId) {
  const { rows } = await query(
    'SELECT COUNT(*) AS n FROM staff WHERE business_id = $1 AND is_active AND id <> $2',
    [businessId, exceptId]
  );
  return Number(rows[0].n);
}

async function countUpcomingAppointments(businessId, id) {
  const { rows } = await query(
    `SELECT COUNT(*) AS n FROM appointments
     WHERE business_id = $1 AND staff_id = $2 AND status = 'confirmed' AND start_at >= NOW()`,
    [businessId, id]
  );
  return Number(rows[0].n);
}

module.exports = { countActive, listByBusiness, listActive, findById, create, update, remove, deactivate, countActiveExcept, countUpcomingAppointments };
