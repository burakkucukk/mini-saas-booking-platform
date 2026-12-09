const AppError = require('../utils/AppError');
const repo = require('../repositories/superAdminRepository');
const plans = require('./planService');

const STATUSES = ['active', 'suspended'];
const VOLUME_DAYS = 30;

async function getOverview() {
  const [t, volume] = await Promise.all([repo.platformTotals(), repo.bookingVolume(VOLUME_DAYS)]);
  return {
    totalBusinesses: t.businesses,
    activeBusinesses: t.active,
    suspendedBusinesses: t.suspended,
    activeProBusinesses: t.active_pro,
    totalCustomers: t.customers,
    totalAppointments: t.appointments,
    estimatedMRR: t.active_pro * plans.PLAN_LIMITS.pro.priceCents / 100,
    planDistribution: [
      { plan: 'free', count: t.free_plans },
      { plan: 'pro', count: t.pro_plans },
    ],
    bookingVolume: volume,
  };
}

async function listBusinesses({ search, plan, status } = {}) {
  if (plan && !plans.isValidPlan(plan)) throw AppError.badRequest("plan must be 'free' or 'pro'.");
  if (status && !STATUSES.includes(status)) throw AppError.badRequest("status must be 'active' or 'suspended'.");
  const term = typeof search === 'string' ? search.trim().slice(0, 100) : '';
  return { businesses: await repo.listBusinesses({ search: term, plan: plan || null, status: status || null }) };
}

/** Returns the refreshed business row after a successful update. */
async function refreshed(id) {
  const { businesses } = await listBusinesses({});
  return { business: businesses.find((b) => b.id === id) };
}

async function setStatus(id, status) {
  if (!STATUSES.includes(status)) throw AppError.badRequest("status must be 'active' or 'suspended'.", { status: 'Invalid status.' });
  if (!(await repo.updateStatus(id, status))) throw AppError.notFound('Business not found.');
  return refreshed(id);
}

async function setPlan(id, plan) {
  if (!plans.isValidPlan(plan)) throw AppError.badRequest("plan must be 'free' or 'pro'.", { plan: 'Invalid plan.' });
  if (!(await repo.updatePlan(id, plan))) throw AppError.notFound('Business not found.');
  return refreshed(id);
}

module.exports = { getOverview, listBusinesses, setStatus, setPlan };
