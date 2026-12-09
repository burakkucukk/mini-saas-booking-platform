const { query } = require('../config/db');

// `db` can be the pool wrapper or a transaction client; both expose .query(text, params).
const run = (db, text, params) => (db ? db.query(text, params) : query(text, params));

async function create(db, { name, email, passwordHash = null, role = 'owner', googleId = null, avatarUrl = null }) {
  const { rows } = await run(
    db,
    `INSERT INTO users (name, email, password_hash, role, google_id, avatar_url) VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, email, role, avatar_url, created_at`,
    [name, email, passwordHash, role, googleId, avatarUrl]
  );
  return rows[0];
}

async function findByEmail(email) {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] || null;
}

async function findByGoogleId(googleId) {
  const { rows } = await query('SELECT * FROM users WHERE google_id = $1', [googleId]);
  return rows[0] || null;
}

async function findById(id) {
  const { rows } = await query('SELECT id, name, email, role, avatar_url FROM users WHERE id = $1', [id]);
  return rows[0] || null;
}

async function findAuthById(id) {
  const { rows } = await query('SELECT id, password_hash FROM users WHERE id = $1', [id]);
  return rows[0] || null;
}

async function updatePasswordHash(db, id, passwordHash) {
  await run(db, 'UPDATE users SET password_hash = $2 WHERE id = $1', [id, passwordHash]);
}

/** Attaches a Google identity to an existing customer account (keeps an avatar that is already set). */
async function linkGoogle(id, googleId, avatarUrl) {
  const { rows } = await query(
    `UPDATE users SET google_id = $2, avatar_url = COALESCE(avatar_url, $3) WHERE id = $1
     RETURNING id, name, email, role, avatar_url`,
    [id, googleId, avatarUrl]
  );
  return rows[0];
}

/** Phone of the customer's most recent booking, used to pre-fill the booking form (users has no phone column). */
async function findLatestPhone(customerId) {
  const { rows } = await query(
    'SELECT client_phone FROM appointments WHERE customer_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1',
    [customerId]
  );
  return rows[0] ? rows[0].client_phone : null;
}

module.exports = { create, findByEmail, findByGoogleId, findById, findAuthById, updatePasswordHash, linkGoogle, findLatestPhone };
