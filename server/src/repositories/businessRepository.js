const { query } = require('../config/db');

const run = (db, text, params) => (db ? db.query(text, params) : query(text, params));

const PROFILE_COLUMNS = 'id, name, slug, category, address, phone, bio, cover_image_url, latitude, longitude, accent_color';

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
  accentColor: r.accent_color,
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
  const { rows } = await query('SELECT id, name, slug, plan, status FROM businesses WHERE owner_id = $1', [ownerId]);
  return rows[0] || null;
}

/** Subscription plan and account status of one business. */
async function getPlanInfo(businessId) {
  const { rows } = await query('SELECT plan, status FROM businesses WHERE id = $1', [businessId]);
  return rows[0] || null;
}

async function setPlan(businessId, plan) {
  const { rows } = await query('UPDATE businesses SET plan = $2 WHERE id = $1 RETURNING plan, status', [businessId, plan]);
  return rows[0] || null;
}

async function findBySlug(slug) {
  const { rows } = await query(`SELECT ${PROFILE_COLUMNS}, status FROM businesses WHERE slug = $1`, [slug]);
  return rows[0] ? { ...toProfile(rows[0]), status: rows[0].status } : null;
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

/** Owner profile update, scoped by business id. */
async function updateProfile(businessId, d) {
  const { rows } = await query(
    `UPDATE businesses
     SET name = $2, category = $3, address = $4, phone = $5, bio = $6, latitude = $7, longitude = $8, accent_color = $9
     WHERE id = $1 RETURNING ${PROFILE_COLUMNS}`,
    [businessId, d.name, d.category, d.address, d.phone, d.bio, d.latitude, d.longitude, d.accentColor]
  );
  return rows[0] ? toProfile(rows[0]) : null;
}

async function setCoverImage(businessId, url) {
  await query('UPDATE businesses SET cover_image_url = $2 WHERE id = $1', [businessId, url]);
}

/** Public explore list with rating / service aggregates (subqueries avoid join fan-out). */
async function listForExplore() {
  const { rows } = await query(
    `SELECT b.id, b.name, b.slug, b.category, b.address, b.phone, b.bio, b.cover_image_url, b.latitude, b.longitude, b.accent_color,
            (SELECT ROUND(AVG(rating)::numeric, 1) FROM reviews WHERE business_id = b.id) AS avg_rating,
            (SELECT COUNT(*) FROM reviews WHERE business_id = b.id)::int AS review_count,
            (SELECT COUNT(*) FROM services WHERE business_id = b.id)::int AS service_count,
            (SELECT COUNT(*) FROM business_photos WHERE business_id = b.id)::int AS photo_count,
            (SELECT MIN(price) FROM services WHERE business_id = b.id) AS starting_price,
            COALESCE((SELECT array_agg(title) FROM services WHERE business_id = b.id), '{}') AS service_titles
     FROM businesses b
     WHERE b.status = 'active'`
  );
  return rows.map((r) => ({
    ...toProfile(r),
    avgRating: r.avg_rating === null ? null : Number(r.avg_rating),
    reviewCount: r.review_count,
    serviceCount: r.service_count,
    photoCount: r.photo_count,
    startingPrice: r.starting_price === null ? null : Number(r.starting_price),
    serviceTitles: r.service_titles,
  }));
}

module.exports = { getPlanInfo, setPlan, updateProfile, setCoverImage, listForExplore, create, findByOwnerId, findBySlug, findById, lockForBooking, findSlugsLike };
