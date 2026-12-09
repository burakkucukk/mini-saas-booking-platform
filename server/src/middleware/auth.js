const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Verifies the Bearer token and sets req.user = { id, role, businessId }.
 * Every owner endpoint takes businessId from here, never from the request body/params (multi-tenant isolation).
 */
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(AppError.unauthorized());

  try {
    const payload = jwt.verify(token, env.jwt.secret);
    req.user = { id: payload.sub, role: payload.role, businessId: payload.businessId };
    next();
  } catch (err) {
    const message = err.name === 'TokenExpiredError' ? 'Your session has expired. Please sign in again.' : 'Invalid token.';
    next(AppError.unauthorized(message));
  }
}

/**
 * Like authenticate, but anonymous requests pass through (req.user stays undefined).
 * A token that is present but invalid is ignored too, so guests can never be blocked from public endpoints.
 */
function optionalAuthenticate(req, res, next) {
  if (!req.headers.authorization) return next();
  authenticate(req, res, () => next());
}

/** RBAC guard: allows only the listed roles. */
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(AppError.forbidden());
  next();
};

const requireSuperAdmin = requireRole('super_admin');

module.exports = { authenticate, optionalAuthenticate, requireRole, requireSuperAdmin };
