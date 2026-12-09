const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const businessRepo = require('../repositories/businessRepository');
const staffRepo = require('../repositories/staffRepository');
const serviceRepo = require('../repositories/serviceRepository');
const invoiceRepo = require('../repositories/invoiceRepository');
const { withTransaction } = require('../config/db');
const plans = require('./planService');

const CARD_BRANDS = ['Visa', 'Mastercard'];

const PLAN_CATALOG = [
  {
    id: 'free',
    name: 'Free',
    priceCents: plans.PLAN_LIMITS.free.priceCents,
    currency: plans.PLAN_LIMITS.free.currency,
    features: ['Up to 2 active staff members', 'Up to 5 services', 'Online booking page & calendar', 'Customer CRM & reviews'],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceCents: plans.PLAN_LIMITS.pro.priceCents,
    currency: plans.PLAN_LIMITS.pro.currency,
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

async function getBilling(businessId) {
  const { plan, status } = await businessRepo.getPlanInfo(businessId);
  return {
    plan,
    status,
    plans: PLAN_CATALOG,
    usage: await getUsage(businessId, plan),
    invoices: await invoiceRepo.listByBusiness(businessId),
  };
}

/**
 * Simulated plan change. Upgrading to Pro needs card details (brand + last 4 digits only; the full number and CVC
 * are never sent or stored) and, in one transaction, switches the plan and records a single paid invoice.
 * Downgrades are refused while current usage exceeds the target plan's limits.
 */
async function changePlan(businessId, input) {
  const v = new Validator();
  if (!plans.isValidPlan(input.plan)) v.fail('plan', "Plan must be 'free' or 'pro'.");
  let card = null;
  if (input.plan === 'pro') {
    const cardholderName = v.string(input.cardholderName, 'cardholderName', { min: 2, max: 80, label: 'Cardholder name' });
    if (!CARD_BRANDS.includes(input.cardBrand)) v.fail('cardBrand', 'Card brand must be Visa or Mastercard.');
    if (typeof input.cardLast4 !== 'string' || !/^\d{4}$/.test(input.cardLast4)) v.fail('cardLast4', 'Card last 4 digits are invalid.');
    card = { cardholderName, cardBrand: input.cardBrand, cardLast4: input.cardLast4 };
  }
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
    await withTransaction(async (client) => {
      // Lock the business row so two concurrent upgrades cannot both be billed.
      await businessRepo.lockForBooking(client, businessId);
      const { rows } = await client.query('SELECT plan FROM businesses WHERE id = $1', [businessId]);
      if (rows[0].plan === input.plan) return;
      await client.query('UPDATE businesses SET plan = $2 WHERE id = $1', [businessId, input.plan]);
      if (input.plan === 'pro') {
        await invoiceRepo.createPaid(client, {
          businessId,
          plan: 'pro',
          description: 'Pro Plan (Monthly)',
          amountCents: plans.PLAN_LIMITS.pro.priceCents,
          currency: plans.PLAN_LIMITS.pro.currency,
          cardBrand: card.cardBrand,
          cardLast4: card.cardLast4,
        });
      }
    });
  }
  return getBilling(businessId);
}

module.exports = { getBilling, changePlan };
