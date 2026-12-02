const AppError = require('../utils/AppError');
const { idParam } = require('../utils/validators');
const businessRepo = require('../repositories/businessRepository');
const favoriteRepo = require('../repositories/favoriteRepository');

async function list(userId) {
  return { favorites: await favoriteRepo.listByUser(userId) };
}

/** Idempotent: favouriting twice is not an error. */
async function add(userId, rawBusinessId) {
  const businessId = idParam(rawBusinessId);
  if (!(await businessRepo.findById(businessId))) throw AppError.notFound('Business not found.');
  await favoriteRepo.add(userId, businessId);
  return { businessId, favorited: true };
}

async function remove(userId, rawBusinessId) {
  const businessId = idParam(rawBusinessId);
  await favoriteRepo.remove(userId, businessId);
  return { businessId, favorited: false };
}

module.exports = { list, add, remove };
