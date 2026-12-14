const path = require('path');
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const cors = require('cors');
const fs = require('fs');
const helmet = require('helmet');
const { apiLimiter } = require('./middleware/rateLimiters');
const openapi = require('./docs/openapi');
const env = require('./config/env');
const { query } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const businessRoutes = require('./routes/businessRoutes');
const customerRoutes = require('./routes/customerRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const publicRoutes = require('./routes/publicRoutes');
const superAdminRoutes = require('./routes/superAdminRoutes');

const app = express();

// Behind Render / Nginx the real client IP comes from X-Forwarded-For (needed by the rate limiters).
app.set('trust proxy', 1);

// CSP is off so Swagger UI's inline scripts/styles work; every other security header stays on.
// CORP cross-origin lets the Vite dev server (5173) embed images served from /uploads.
// COOP same-origin-allow-popups keeps the Google Identity Services popup able to postMessage back to the page.
// Referrer-Policy strict-origin-when-cross-origin sends the Referer header required by OpenStreetMap tiles.
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);
app.use(cors({ origin: env.clientOrigin }));
app.use(express.json({ limit: '100kb' }));

// Health check (also verifies the database connection).
app.get('/api/health', async (req, res, next) => {
  try {
    const { rows } = await query('SELECT NOW() AS server_time');
    res.json({ status: 'ok', database: 'connected', serverTime: rows[0].server_time });
  } catch (err) {
    next(err);
  }
});

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), { index: false, maxAge: '1h' }));

// Interactive API docs (Swagger UI) and the raw OpenAPI document.
app.get('/api/docs.json', (req, res) => res.json(openapi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'Mini-SaaS API Docs', swaggerOptions: { persistAuthorization: true } }));

app.use('/api', apiLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/business', businessRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/super-admin', superAdminRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });
});

// Single-service production: serve the built SPA (with history fallback) next to the API.
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (env.nodeEnv === 'production' && env.serveClient && fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api(\/|$)|uploads(\/|$)).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// Central error handler. Express 5 forwards rejected async handlers here automatically.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON.' } });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  const body = {
    code: err.code || 'INTERNAL_ERROR',
    message: status >= 500 ? 'Something went wrong on our side.' : err.message,
  };
  if (err.details) body.details = err.details;
  if (err.extra && status < 500) Object.assign(body, err.extra);
  res.status(status).json({ error: body });
});

module.exports = app;