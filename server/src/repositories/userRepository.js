const { query } = require('../config/db');

// `db` can be the pool wrapper or a transaction client; both expose .query(text, params).
const run = (db, text, params) => (db ? db.query(text, params) : query(text, params));

async function create(db, { name, email, passwordHash, role = 'owner' }) {
  const { rows } = await run(
    db,
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at`,
    [name, email, passwordHash, role]
  );
  return rows[0];
}

async function findByEmail(email) {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] || null;
}

module.exports = { create, findByEmail };
