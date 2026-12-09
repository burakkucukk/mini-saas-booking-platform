const { query } = require('../config/db');

// `db` can be the pool wrapper or a transaction client; both expose .query(text, params).
const run = (db, text, params) => (db ? db.query(text, params) : query(text, params));

/** Stores a new token hash and voids any earlier unused tokens of the same user. */
async function create(db, userId, tokenHash, expiresAt) {
  await run(db, 'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL', [userId]);
  await run(db, 'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)', [userId, tokenHash, expiresAt]);
}

/** Locks and returns a still-valid (unused, unexpired) token row, or null. Call inside a transaction. */
async function lockValidByHash(db, tokenHash) {
  const { rows } = await run(
    db,
    `SELECT id, user_id FROM password_reset_tokens
     WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
     FOR UPDATE`,
    [tokenHash]
  );
  return rows[0] || null;
}

async function markUsed(db, id) {
  await run(db, 'UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1', [id]);
}

module.exports = { create, lockValidByHash, markUsed };
