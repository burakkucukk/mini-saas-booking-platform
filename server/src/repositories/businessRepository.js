const { query } = require('../config/db');

const run = (db, text, params) => (db ? db.query(text, params) : query(text, params));

async function create(db, { name, slug, ownerId }) {
  const { rows } = await run(
    db,
    'INSERT INTO businesses (name, slug, owner_id) VALUES ($1, $2, $3) RETURNING id, name, slug',
    [name, slug, ownerId]
  );
  return rows[0];
}

async function findByOwnerId(ownerId) {
  const { rows } = await query('SELECT id, name, slug FROM businesses WHERE owner_id = $1', [ownerId]);
  return rows[0] || null;
}

/** Slugs equal to `base` or `base-<n>`, used to pick a free suffix. */
async function findSlugsLike(db, base) {
  const escaped = base.replace(/[\\%_]/g, '\\$&');
  const { rows } = await run(db, 'SELECT slug FROM businesses WHERE slug = $1 OR slug LIKE $2', [base, `${escaped}-%`]);
  return rows.map((r) => r.slug);
}

module.exports = { create, findByOwnerId, findSlugsLike };
