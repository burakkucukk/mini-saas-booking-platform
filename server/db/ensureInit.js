// Production first-boot setup (AUTO_INIT_DB=true): apply pending migrations, and load the demo seed
// only when the platform has no business at all. A database that already holds data is never reset.
const { query } = require('../src/config/db');
const { runMigrations } = require('./migrator');

async function ensureInit() {
  await runMigrations();
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM businesses');
  if (rows[0].n === 0) {
    console.log('No businesses found: loading demo seed data.');
    const { seed } = require('./seed'); // required lazily: seed.js wipes tables when run
    await seed();
  } else {
    console.log(`Database already has ${rows[0].n} business(es): seed skipped.`);
  }
}

module.exports = { ensureInit };
