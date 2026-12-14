const { Pool } = require('pg');
const env = require('./env');

// Every connection uses the app time zone (Europe/Istanbul).
const pool = new Pool({
  ...(env.databaseUrl ? { connectionString: env.databaseUrl } : env.db),
  ...(env.dbSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  max: 10,
  idleTimeoutMillis: 30000,
  options: '-c timezone=Europe/Istanbul',
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

/** Run a single query. */
const query = (text, params) => pool.query(text, params);

/**
 * Run a callback inside a transaction (BEGIN ... COMMIT / ROLLBACK).
 * The callback receives a dedicated client.
 */
async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTransaction };
