const { query } = require('../config/db');

const run = (db, text, params) => (db ? db.query(text, params) : query(text, params));

const PROFILE_COLUMNS = 'id, name, slug, category, address, phone, bio, cover_image_url, latitude, longitude';

const toProfile = (r) => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  category: r.category,
  address: r.address,
  phone: r.phone,
  bio: r.bio,
  coverImageUrl: r.cover_image_url,
  latitude: r.latitude,
  longitude: r.longitude,
});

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

async function findBySlug(slug) {
  const { rows } = await query(`SELECT ${PROFILE_COLUMNS} FROM businesses WHERE slug = $1`, [slug]);
  return rows[0] ? toProfile(rows[0]) : null;
}

async function findById(businessId) {
  const { rows } = await query(`SELECT ${PROFILE_COLUMNS} FROM businesses WHERE id = $1`, [businessId]);
  return rows[0] ? toProfile(rows[0]) : null;
}

/** Row-level lock on the business row: serialises concurrent bookings of the same business. */
async function lockForBooking(client, businessId) {
  await client.query('SELECT id FROM businesses WHERE id = $1 FOR UPDATE', [businessId]);
}

/** Slugs equal to `base` or `base-<n>`, used to pick a free suffix. */
async function findSlugsLike(db, base) {
  const escaped = base.replace(/[\%_]/g, '\$&');
  const { rows } = await run(db, 'SELECT slug FROM businesses WHERE slug = $1 OR slug LIKE $2', [base, `${escaped}-%`]);
  return rows.map((r) => r.slug);
}

module.exports = { create, findByOwnerId, findBySlug, findById, lockForBooking, findSlugsLike };
