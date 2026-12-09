const AppError = require('../utils/AppError');
const businessRepo = require('../repositories/businessRepository');

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Suspended businesses keep read access (so the owner can see the suspension notice) but every write is refused.
 * The status is read from the database on each request, so a suspension takes effect immediately.
 */
async function blockWritesWhenSuspended(req, res, next) {
  if (READ_METHODS.has(req.method)) return next();
  const info = await businessRepo.getPlanInfo(req.user.businessId);
  if (info && info.status === 'suspended') {
    throw new AppError(403, 'BUSINESS_SUSPENDED', 'Your account is suspended. Contact support to restore access.');
  }
  next();
}

module.exports = { blockWritesWhenSuspended };
