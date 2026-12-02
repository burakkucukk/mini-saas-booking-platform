const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const { query } = require('./config/db');

const app = express();

app.use(cors({ origin: env.clientOrigin }));
app.use(express.json());

// Health check (also verifies the database connection).
app.get('/api/health', async (req, res, next) => {
  try {
    const { rows } = await query('SELECT NOW() AS server_time');
    res.json({ status: 'ok', database: 'connected', serverTime: rows[0].server_time });
  } catch (err) {
    next(err);
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } });
});

// Central error handler.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: status >= 500 ? 'Something went wrong on our side.' : err.message,
    },
  });
});

module.exports = app;
