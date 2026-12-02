const { query } = require('../config/db');

/** The customer's favourite businesses (same card data as the explore list), newest first. */
async function listByUser(userId) {
  const { rows } = await query(
    `SELECT b.id, b.name, b.slug, b.category, b.address, b.cover_image_url, b.accent_color, f.created_at,
            (SELECT ROUND(AVG(rating)::numeric, 1) FROM reviews WHERE business_id = b.id) AS avg_rating,
            (SELECT COUNT(*) FROM reviews WHERE business_id = b.id)::int AS review_count,
            (SELECT MIN(price) FROM services WHERE business_id = b.id) AS starting_price
     FROM favorites f JOIN businesses b ON b.id = f.business_id
     WHERE f.user_id = $1
     ORDER BY f.created_at DESC, f.id DESC`,
    [userId]
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    category: r.category,
    address: r.address,
    coverImageUrl: r.cover_image_url,
    accentColor: r.accent_color,
    avgRating: r.avg_rating === null ? null : Number(r.avg_rating),
    reviewCount: r.review_count,
    startingPrice: r.starting_price === null ? null : Number(r.starting_price),
    favoritedAt: r.created_at,
  }));
}

async function add(userId, businessId) {
  await query('INSERT INTO favorites (user_id, business_id) VALUES ($1, $2) ON CONFLICT (user_id, business_id) DO NOTHING', [userId, businessId]);
}

async function remove(userId, businessId) {
  await query('DELETE FROM favorites WHERE user_id = $1 AND business_id = $2', [userId, businessId]);
}

module.exports = { listByUser, add, remove };
