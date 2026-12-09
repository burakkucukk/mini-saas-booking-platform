const { query } = require('../config/db');

const COLUMNS = 'id, title, duration_min, price';

const toModel = (r) => ({
  id: r.id,
  title: r.title,
  durationMin: r.duration_min,
  price: Number(r.price),
});

// Every function requires businessId: tenant isolation is enforced in SQL.

async function listByBusiness(businessId) {
  const { rows } = await query(`SELECT ${COLUMNS} FROM services WHERE business_id = $1 ORDER BY title`, [businessId]);
  return rows.map(toModel);
}

async function count(businessId) {
  const { rows } = await query('SELECT COUNT(*) AS n FROM services WHERE business_id = $1', [businessId]);
  return Number(rows[0].n);
}

async function findById(businessId, id) {
  const { rows } = await query(`SELECT ${COLUMNS} FROM services WHERE id = $2 AND business_id = $1`, [businessId, id]);
  return rows[0] ? toModel(rows[0]) : null;
}

async function create(businessId, { title, durationMin, price }) {
  const { rows } = await query(
    `INSERT INTO services (business_id, title, duration_min, price) VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [businessId, title, durationMin, price]
  );
  return toModel(rows[0]);
}

async function update(businessId, id, { title, durationMin, price }) {
  const { rows } = await query(
    `UPDATE services SET title = $3, duration_min = $4, price = $5
     WHERE id = $2 AND business_id = $1 RETURNING ${COLUMNS}`,
    [businessId, id, title, durationMin, price]
  );
  return rows[0] ? toModel(rows[0]) : null;
}

async function remove(businessId, id) {
  const { rowCount } = await query('DELETE FROM services WHERE id = $2 AND business_id = $1', [businessId, id]);
  return rowCount > 0;
}

module.exports = { count, listByBusiness, findById, create, update, remove };
