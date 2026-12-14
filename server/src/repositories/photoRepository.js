const { query, withTransaction } = require('../config/db');

const toPhoto = (r) => ({ id: r.id, imageUrl: r.image_url, sortOrder: r.sort_order });

/** Gallery of one business, cover first. */
async function listByBusiness(businessId, db) {
  const { rows } = await (db || { query }).query(
    'SELECT id, image_url, sort_order FROM business_photos WHERE business_id = $1 ORDER BY sort_order, id',
    [businessId]
  );
  return rows.map(toPhoto);
}

/** Re-numbers the gallery 0..n-1 in its current order and mirrors the first photo into businesses.cover_image_url. */
async function normalizeAndSyncCover(client, businessId) {
  await client.query(
    `UPDATE business_photos p SET sort_order = r.rn
     FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY sort_order, id) - 1 AS rn FROM business_photos WHERE business_id = $1) r
     WHERE p.id = r.id AND p.sort_order <> r.rn`,
    [businessId]
  );
  await client.query(
    `UPDATE businesses SET cover_image_url =
       (SELECT image_url FROM business_photos WHERE business_id = $1 ORDER BY sort_order, id LIMIT 1)
     WHERE id = $1`,
    [businessId]
  );
}

/**
 * Appends photos unless the 6-photo cap would be exceeded (returns null then). The business row lock
 * serialises concurrent uploads so the cap cannot be bypassed.
 */
async function addMany(businessId, urls, max) {
  return withTransaction(async (client) => {
    await client.query('SELECT id FROM businesses WHERE id = $1 FOR UPDATE', [businessId]);
    const { rows } = await client.query('SELECT COUNT(*)::int AS n, COALESCE(MAX(sort_order), -1) AS top FROM business_photos WHERE business_id = $1', [businessId]);
    if (rows[0].n + urls.length > max) return null;
    let order = rows[0].top;
    for (const url of urls) {
      order += 1;
      await client.query('INSERT INTO business_photos (business_id, image_url, sort_order) VALUES ($1,$2,$3)', [businessId, url, order]);
    }
    await normalizeAndSyncCover(client, businessId);
    return listByBusiness(businessId, client);
  });
}

/** Moves one photo to sort_order 0. Returns null when it does not belong to the business. */
async function makeCover(businessId, photoId) {
  return withTransaction(async (client) => {
    await client.query('SELECT id FROM businesses WHERE id = $1 FOR UPDATE', [businessId]);
    const { rowCount } = await client.query('UPDATE business_photos SET sort_order = -1 WHERE id = $1 AND business_id = $2', [photoId, businessId]);
    if (!rowCount) return null;
    await normalizeAndSyncCover(client, businessId);
    return listByBusiness(businessId, client);
  });
}

/**
 * Applies a new gallery order. `photoIds` must be exactly this business's photos (no more, no fewer, no duplicates);
 * returns null otherwise. Runs under the business row lock and mirrors the first photo into the cover column.
 */
async function reorder(businessId, photoIds) {
  return withTransaction(async (client) => {
    await client.query('SELECT id FROM businesses WHERE id = $1 FOR UPDATE', [businessId]);
    const { rows } = await client.query('SELECT id FROM business_photos WHERE business_id = $1', [businessId]);
    const owned = new Set(rows.map((r) => r.id));
    if (photoIds.length !== owned.size || new Set(photoIds).size !== photoIds.length || !photoIds.every((id) => owned.has(id))) return null;
    await client.query(
      `UPDATE business_photos p SET sort_order = o.ord - 1
       FROM unnest($2::int[]) WITH ORDINALITY AS o(id, ord)
       WHERE p.id = o.id AND p.business_id = $1`,
      [businessId, photoIds]
    );
    await normalizeAndSyncCover(client, businessId);
    return listByBusiness(businessId, client);
  });
}

/** Deletes one photo; returns { removedUrl, photos } or null when it is not this business's photo. */
async function remove(businessId, photoId) {
  return withTransaction(async (client) => {
    await client.query('SELECT id FROM businesses WHERE id = $1 FOR UPDATE', [businessId]);
    const { rows } = await client.query('DELETE FROM business_photos WHERE id = $1 AND business_id = $2 RETURNING image_url', [photoId, businessId]);
    if (!rows[0]) return null;
    await normalizeAndSyncCover(client, businessId);
    return { removedUrl: rows[0].image_url, photos: await listByBusiness(businessId, client) };
  });
}

/**
 * Legacy single-cover endpoints: swaps the current cover photo (lowest sort_order) for `url`,
 * or just removes it when url is null. Returns the replaced file's URL, if any.
 */
async function replaceCover(businessId, url) {
  return withTransaction(async (client) => {
    await client.query('SELECT id FROM businesses WHERE id = $1 FOR UPDATE', [businessId]);
    const { rows } = await client.query(
      `DELETE FROM business_photos WHERE id = (SELECT id FROM business_photos WHERE business_id = $1 ORDER BY sort_order, id LIMIT 1) RETURNING image_url`,
      [businessId]
    );
    if (url) await client.query('INSERT INTO business_photos (business_id, image_url, sort_order) VALUES ($1,$2,-1)', [businessId, url]);
    await normalizeAndSyncCover(client, businessId);
    return rows[0]?.image_url || null;
  });
}

module.exports = { listByBusiness, addMany, makeCover, reorder, remove, replaceCover };
