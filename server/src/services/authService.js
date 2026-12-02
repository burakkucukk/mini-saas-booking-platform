const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const { slugify } = require('../utils/slug');
const userRepo = require('../repositories/userRepository');
const businessRepo = require('../repositories/businessRepository');
const workingHoursRepo = require('../repositories/workingHoursRepository');
const staffRepo = require('../repositories/staffRepository');

// Default schedule created for every new business: Mon-Fri 09:00-18:00 (0 = Sunday).
const DEFAULT_HOURS = [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, startTime: '09:00', endTime: '18:00' }));

const UNIQUE_VIOLATION = '23505';

// A dummy hash so unknown emails cost the same time as wrong passwords.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', env.bcryptSaltRounds);

function signToken(user, business) {
  return jwt.sign({ role: user.role, businessId: business.id }, env.jwt.secret, {
    subject: String(user.id),
    expiresIn: env.jwt.expiresIn,
  });
}

function buildSession(user, business) {
  return {
    token: signToken(user, business),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    business: { id: business.id, name: business.name, slug: business.slug },
  };
}

/** Picks "base", "base-2", "base-3"... whichever is free. */
async function pickFreeSlug(db, base) {
  const taken = new Set(await businessRepo.findSlugsLike(db, base));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

/**
 * Registers an owner. ONE transaction creates:
 *   users -> businesses (unique slug) -> default working hours -> default staff member (the owner).
 * Any failure rolls everything back.
 */
async function register(input) {
  const v = new Validator();
  const name = v.string(input.name, 'name', { min: 2, max: 100, label: 'Name' });
  const email = v.email(input.email);
  const password = v.password(input.password);
  const businessName = v.string(input.businessName, 'businessName', { min: 2, max: 150, label: 'Business name' });
  const customSlug = input.slug ? v.slug(input.slug) : null;
  v.throwIfInvalid();

  const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);

  // Two simultaneous sign-ups can pick the same auto-generated slug; retry with a fresh suffix.
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const { user, business } = await withTransaction(async (client) => {
        const slug = customSlug || (await pickFreeSlug(client, slugify(businessName)));
        const createdUser = await userRepo.create(client, { name, email, passwordHash, role: 'owner' });
        const createdBusiness = await businessRepo.create(client, { name: businessName, slug, ownerId: createdUser.id });
        for (const day of DEFAULT_HOURS) {
          await workingHoursRepo.insert(client, createdBusiness.id, day);
        }
        await staffRepo.create(client, createdBusiness.id, { name, title: 'Owner' });
        return { user: createdUser, business: createdBusiness };
      });
      return buildSession(user, business);
    } catch (err) {
      if (err.code !== UNIQUE_VIOLATION) throw err;
      if (err.constraint === 'users_email_key') {
        throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
      }
      if (err.constraint === 'businesses_slug_key') {
        if (customSlug) throw new AppError(409, 'SLUG_TAKEN', 'This booking link is already taken. Try another one.');
        if (attempt < 3) continue;
      }
      throw err;
    }
  }
  throw new AppError(409, 'SLUG_TAKEN', 'Could not generate a unique booking link. Please try again.');
}

async function login(input) {
  const v = new Validator();
  const email = v.email(input.email);
  if (typeof input.password !== 'string' || !input.password) v.fail('password', 'Password is required.');
  v.throwIfInvalid();

  const user = await userRepo.findByEmail(email);
  const ok = await bcrypt.compare(input.password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) throw AppError.unauthorized('Invalid email or password.');

  const business = await businessRepo.findByOwnerId(user.id);
  if (!business) throw AppError.forbidden('No business is linked to this account.');
  return buildSession(user, business);
}

module.exports = { register, login };
