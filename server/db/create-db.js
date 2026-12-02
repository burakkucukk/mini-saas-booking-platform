// Creates the target database if it does not exist yet.
const { Client } = require('pg');
const env = require('../src/config/env');

(async () => {
  const admin = new Client({ ...env.db, database: 'postgres' });
  await admin.connect();
  try {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [env.db.database]);
    if (rowCount) {
      console.log(`Database "${env.db.database}" already exists.`);
    } else {
      await admin.query(`CREATE DATABASE "${env.db.database.replace(/"/g, '""')}"`);
      console.log(`Database "${env.db.database}" created.`);
    }
  } finally {
    await admin.end();
  }
})().catch((err) => {
  console.error('Could not create database:', err.message);
  process.exit(1);
});
