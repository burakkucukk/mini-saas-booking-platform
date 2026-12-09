// Pure subscription-plan rules (no DB): limits, limit checks and downgrade validation.
// `null` means unlimited.
const PLAN_LIMITS = {
  free: { staff: 2, services: 5, priceCents: 0, currency: 'TRY' },
  pro: { staff: null, services: null, priceCents: 99000, currency: 'TRY' },
};

const PLANS = Object.keys(PLAN_LIMITS);
const RESOURCES = ['staff', 'services'];

const isValidPlan = (plan) => PLANS.includes(plan);

/** Limits of a plan; unknown plans fall back to the most restrictive (free) one. */
const getLimits = (plan) => PLAN_LIMITS[plan] || PLAN_LIMITS.free;

/** Limit of one resource ('staff' | 'services') for a plan, or null when unlimited. */
const limitFor = (plan, resource) => getLimits(plan)[resource];

/** True when adding one more `resource` would exceed the plan limit. */
function isLimitReached(plan, resource, used) {
  const limit = limitFor(plan, resource);
  return limit !== null && used >= limit;
}

/**
 * Whether a business with the given usage can move to `targetPlan`.
 * Returns { ok, violations: [{ resource, used, limit }] }.
 */
function checkPlanChange(targetPlan, usage) {
  const violations = RESOURCES.filter((resource) => {
    const limit = limitFor(targetPlan, resource);
    return limit !== null && usage[resource] > limit;
  }).map((resource) => ({ resource, used: usage[resource], limit: limitFor(targetPlan, resource) }));
  return { ok: violations.length === 0, violations };
}

module.exports = { PLAN_LIMITS, PLANS, isValidPlan, getLimits, limitFor, isLimitReached, checkPlanChange };
