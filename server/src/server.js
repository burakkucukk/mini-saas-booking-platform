const env = require('./config/env');
const app = require('./app');

app.listen(env.port, () => {
  console.log(`Mini-SaaS API listening on http://localhost:${env.port}`);
});
