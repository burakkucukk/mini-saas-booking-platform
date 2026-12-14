const { rateLimit } = require('express-rate-limit');

const WINDOW_MS = 15 * 60 * 1000;

// Jest suites hit the API hundreds of times from one IP, so limiting is off under NODE_ENV=test
// unless a suite opts in with ENABLE_RATE_LIMIT_IN_TEST=true. Evaluated per request on purpose.
const skip = () => process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true';

const create = (limit) => rateLimit({
  windowMs: WINDOW_MS,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip,
  handler: (req, res) => {
    res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' } });
  },
});

module.exports = {
  /** Login, register, forgot/reset password: 20 requests / 15 min per IP. */
  authLimiter: create(20),
  /** Public booking creation and photo/cover uploads: 30 requests / 15 min per IP. */
  uploadLimiter: create(30),
  bookingLimiter: create(30),
  /** Catch-all for /api: 300 requests / 15 min per IP. */
  apiLimiter: create(300),
};
