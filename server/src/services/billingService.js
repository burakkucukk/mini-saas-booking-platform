const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const businessRepo = require('../repositories/businessRepository');
const staffRepo = require('../repositories/staffRepository');
const serviceRepo = require('../repositories/serviceRepository');
const plans = require('./planService');

const PLAN_CATALOG = [
  {
    id: 'free',
    name: 'Free',
    priceUsd: plans.PLAN_LIMITS.free.priceUsd,
    features: ['Up to 2 active staff members', 'Up to 5 services', 'Online booking page & calendar', 'Customer CRM & reviews'],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceUsd: plans.PLAN_LIMITS.pro.priceUsd,
    features: ['Unlimited staff members', 'Unlimited services', 'Everything in Free', 'Priority support'],
  },
];

/** Live usage counters in the shape the Billing page needs (limit null = unlimited). */
async function getUsage(businessId, plan) {
  const [staffUsed, servicesUsed] = await Promise.all([staffRepo.countActive(businessId), serviceRepo.count(businessId)]);
  return {
    staffUsed,
    staffLimit: plans.limitFor(plan, 'staff'),
    servicesUsed,
    servicesLimit: plans.limitFor(plan, 'services'),
  };
}

/** Demo invoices: Pro businesses get the last three monthly invoices (there is no real payment provider). */
function demoInvoices(businessId, plan, now = new Date()) {
  if (plan !== 'pro') return [];
  return [0, 1, 2].map((back) => {
    const issued = new Date(Date.UTC(now.getFullYear(), now.getMonth() - back, 1));
    const ym = `${issued.getUTCFullYear()}${String(issued.getUTCMonth() + 1).padStart(2, '0')}`;
    return {
      id: `INV-${businessId}-${ym}`,
      issuedAt: issued.toISOString().slice(0, 10),
      description: 'Pro plan — monthly subscription',
      amountUsd: plans.PLAN_LIMITS.pro.priceUsd,
      status: 'paid',
    };
  });
}

async function getBilling(businessId) {
  const { plan, status } = await businessRepo.getPlanInfo(businessId);
  return {
    plan,
    status,
    plans: PLAN_CATALOG,
    usage: await getUsage(businessId, plan),
    invoices: demoInvoices(businessId, plan),
  };
}

/** One-click demo plan change. Downgrades are refused while current usage exceeds the target plan's limits. */
async function changePlan(businessId, input) {
  const v = new Validator();
  if (!plans.isValidPlan(input.plan)) v.fail('plan', "Plan must be 'free' or 'pro'.");
  v.throwIfInvalid();

  const current = await businessRepo.getPlanInfo(businessId);
  if (current.plan !== input.plan) {
    const usage = await getUsage(businessId, current.plan);
    const check = plans.checkPlanChange(input.plan, { staff: usage.staffUsed, services: usage.servicesUsed });
    if (!check.ok) {
      const detail = check.violations.map((x) => `${x.used} ${x.resource} (limit ${x.limit})`).join(' and ');
      throw AppError.conflict(
        `You currently use ${detail}. Remove or deactivate the extras before switching to the ${input.plan} plan.`,
        'DOWNGRADE_BLOCKED'
      );
    }
    await businessRepo.setPlan(businessId, input.plan);
  }
  return getBilling(businessId);
}

module.exports = { getBilling, changePlan, demoInvoices };
