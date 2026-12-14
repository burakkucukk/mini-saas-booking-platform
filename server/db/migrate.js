// SQL migration CLI. Usage: node db/migrate.js [--fresh]
const { pool } = require('../src/config/db');
const { runMigrations } = require('./migrator');

runMigrations({ fresh: process.argv.includes('--fresh') })
  .catch((err) => { console.error(err.message); process.exitCode = 1; })
  .finally(() => pool.end());
