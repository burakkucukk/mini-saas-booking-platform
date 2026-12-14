// Reusable SQL migration runner (used by db/migrate.js and by the production auto-init).
const fs = require('fs');
const path = require('path');
const { pool } = require('../src/config/db');

const dir = path.join(__dirname, 'migrations');

/** Applies every pending migration in order; with `fresh` the public schema is dropped first. */
async function runMigrations({ fresh = false, log = console.log } = {}) {
  if (fresh) {
    log('Dropping all tables...');
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  }

  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);

  const applied = new Set((await pool.query('SELECT filename FROM schema_migrations')).rows.map((r) => r.filename));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(fs.readFileSync(path.join(dir, file), 'utf8'));
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
      await client.query('COMMIT');
      log(`Applied ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`${file} failed: ${err.message}`);
    } finally {
      client.release();
    }
  }
  log('Migrations up to date.');
}

module.exports = { runMigrations };
