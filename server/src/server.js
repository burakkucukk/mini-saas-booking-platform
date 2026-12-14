const env = require('./config/env');
const app = require('./app');

async function start() {
  if (env.autoInitDb) {
    const { ensureInit } = require('../db/ensureInit');
    await ensureInit();
  }
  app.listen(env.port, () => {
    console.log(`Mini-SaaS API listening on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});
