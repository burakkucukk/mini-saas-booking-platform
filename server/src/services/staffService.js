const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const staffRepo = require('../repositories/staffRepository');

const FK_VIOLATION = '23503';

function parseInput(input) {
  const v = new Validator();
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length > 100) v.fail('title', 'Title must be at most 100 characters.');
  if (input.isActive !== undefined && typeof input.isActive !== 'boolean') v.fail('isActive', 'Status must be true or false.');
  const data = {
    name: v.string(input.name, 'name', { min: 2, max: 100, label: 'Name' }),
    title: title || null,
    isActive: input.isActive !== false,
  };
  v.throwIfInvalid();
  return data;
}

/** A business must always keep at least one bookable (active) staff member. */
async function assertNotLastActive(businessId, id) {
  if ((await staffRepo.countActiveExcept(businessId, id)) === 0) {
    throw AppError.conflict('At least one active staff member is required to accept bookings.', 'LAST_ACTIVE_STAFF');
  }
}

const list = (businessId) => staffRepo.listByBusiness(businessId);

const create = (businessId, input) => staffRepo.create(pool, businessId, parseInput(input));

async function update(businessId, id, input) {
  const data = parseInput(input);
  const current = await staffRepo.findById(businessId, id);
  if (!current) throw AppError.notFound('Staff member not found.');
  if (current.isActive && !data.isActive) await assertNotLastActive(businessId, id);
  return staffRepo.update(businessId, id, data);
}

/**
 * Upcoming confirmed appointments block deletion (409). Staff with only past appointments cannot be hard-deleted
 * (appointments keep a reference), so they are deactivated instead. Returns { deactivated, staff? }.
 */
async function remove(businessId, id) {
  const current = await staffRepo.findById(businessId, id);
  if (!current) throw AppError.notFound('Staff member not found.');
  if (current.isActive) await assertNotLastActive(businessId, id);

  if ((await staffRepo.countUpcomingAppointments(businessId, id)) > 0) {
    throw AppError.conflict(
      'This staff member has upcoming appointments. Reassign or cancel them first, or deactivate the member instead.',
      'STAFF_HAS_APPOINTMENTS'
    );
  }
  try {
    await staffRepo.remove(businessId, id);
    return { deactivated: false };
  } catch (err) {
    if (err.code !== FK_VIOLATION) throw err;
    return { deactivated: true, staff: await staffRepo.deactivate(businessId, id) };
  }
}

module.exports = { list, create, update, remove };
