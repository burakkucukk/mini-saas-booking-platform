const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const serviceRepo = require('../repositories/serviceRepository');
const businessRepo = require('../repositories/businessRepository');
const plans = require('./planService');

const FK_VIOLATION = '23503';

function parseInput(input) {
  const v = new Validator();
  const data = {
    title: v.string(input.title, 'title', { max: 150, label: 'Title' }),
    durationMin: v.integer(input.durationMin, 'durationMin', { min: 5, max: 600, label: 'Duration (min)' }),
    price: v.money(input.price, 'price', { label: 'Price' }),
  };
  v.throwIfInvalid();
  return data;
}

const list = (businessId) => serviceRepo.listByBusiness(businessId);

async function create(businessId, input) {
  const data = parseInput(input);
  const { plan } = await businessRepo.getPlanInfo(businessId);
  if (plans.isLimitReached(plan, 'services', await serviceRepo.count(businessId))) {
    const limit = plans.limitFor(plan, 'services');
    throw AppError.planLimit(`Your ${plan} plan allows up to ${limit} services. Upgrade to Pro to add more.`, { limit, plan });
  }
  return serviceRepo.create(businessId, data);
}

async function update(businessId, id, input) {
  const service = await serviceRepo.update(businessId, id, parseInput(input));
  if (!service) throw AppError.notFound('Service not found.');
  return service;
}

async function remove(businessId, id) {
  try {
    const deleted = await serviceRepo.remove(businessId, id);
    if (!deleted) throw AppError.notFound('Service not found.');
  } catch (err) {
    if (err.code === FK_VIOLATION) {
      throw AppError.conflict('This service has appointments and cannot be deleted.', 'SERVICE_IN_USE');
    }
    throw err;
  }
}

module.exports = { list, create, update, remove };
