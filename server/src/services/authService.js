const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const env = require('../config/env');
const { withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const { slugify } = require('../utils/slug');
const { normalizeMobile, PHONE_ERROR } = require('../utils/phone');
const userRepo = require('../repositories/userRepository');
const resetRepo = require('../repositories/passwordResetRepository');
const businessRepo = require('../repositories/businessRepository');
const workingHoursRepo = require('../repositories/workingHoursRepository');
const staffRepo = require('../repositories/staffRepository');

// Default schedule created for every new business: Mon-Fri 09:00-18:00 (0 = Sunday).
const DEFAULT_HOURS = [1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, startTime: '09:00', endTime: '18:00' }));

const RESET_TOKEN_TTL_MIN = 15;
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

const UNIQUE_VIOLATION = '23505';

// A dummy hash so unknown emails cost the same time as wrong passwords.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', env.bcryptSaltRounds);

function signToken(user, business) {
  // Customers have no business, so the businessId claim is simply omitted.
  return jwt.sign({ role: user.role, businessId: business ? business.id : undefined }, env.jwt.secret, {
    subject: String(user.id),
    expiresIn: env.jwt.expiresIn,
  });
}

const publicUser = (user, phone) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatarUrl: user.avatar_url || null,
  ...(user.role === 'customer' ? { phone: phone || null } : {}),
});

const publicBusiness = (business) =>
  business
    ? { id: business.id, name: business.name, slug: business.slug, plan: business.plan || 'free', status: business.status || 'active' }
    : null;

/** { token, user, business } — business is null for customers. */
async function buildSession(user, business = null) {
  const phone = user.role === 'customer' ? await userRepo.findLatestPhone(user.id) : null;
  return {
    token: signToken(user, business),
    user: publicUser(user, phone),
    business: publicBusiness(business),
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
      return await buildSession(user, business);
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

/** Customer sign-up: creates only a users row (role = customer); no business, staff or working hours. */
async function registerCustomer(input) {
  const v = new Validator();
  const name = v.string(input.name, 'name', { min: 2, max: 100, label: 'Name' });
  const email = v.email(input.email);
  const password = v.password(input.password);
  // The phone is optional; when sent it must be a valid Turkish mobile number.
  const hasPhone = typeof input.phone === 'string' && input.phone.trim() !== '';
  if (hasPhone && !normalizeMobile(input.phone)) v.fail('phone', PHONE_ERROR);
  v.throwIfInvalid();

  const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
  try {
    const user = await userRepo.create(null, { name, email, passwordHash, role: 'customer' });
    return await buildSession(user);
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION && err.constraint === 'users_email_key') {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    }
    throw err;
  }
}

/** Email + password sign-in for both roles. Owners also get their business. */
async function login(input) {
  const v = new Validator();
  const email = v.email(input.email);
  if (typeof input.password !== 'string' || !input.password) v.fail('password', 'Password is required.');
  v.throwIfInvalid();

  const user = await userRepo.findByEmail(email);
  // Google-only customers have no password hash; they still pay the dummy-compare cost.
  const ok = await bcrypt.compare(input.password, user && user.password_hash ? user.password_hash : DUMMY_HASH);
  if (!user || !user.password_hash || !ok) throw AppError.unauthorized('Invalid email or password.');

  // Customers and platform admins have no business.
  if (user.role !== 'owner') return buildSession(user);
  const business = await businessRepo.findByOwnerId(user.id);
  if (!business) throw AppError.forbidden('No business is linked to this account.');
  return buildSession(user, business);
}

let googleClient = null;

/** Verifies a Google ID token (audience = our client id). Returns { sub, email, name, picture }. */
async function verifyGoogleCredential(credential) {
  if (!env.googleClientId) {
    throw new AppError(503, 'GOOGLE_NOT_CONFIGURED', 'Google sign-in is not configured on this server.');
  }
  googleClient = googleClient || new OAuth2Client(env.googleClientId);
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: env.googleClientId });
    return ticket.getPayload();
  } catch {
    throw AppError.unauthorized('Google sign-in failed. Please try again.');
  }
}

/**
 * Google sign-in (customers only). An existing customer is matched by google_id, then by email (and linked).
 * An email that belongs to a business owner is refused: owners sign in with their password, so a Google
 * identity can never take over a business account.
 */
async function googleLogin(input) {
  if (typeof input.credential !== 'string' || !input.credential) {
    throw AppError.badRequest('Google credential is required.', { credential: 'Google credential is required.' });
  }
  const profile = await verifyGoogleCredential(input.credential);
  if (!profile.email || profile.email_verified === false) {
    throw AppError.unauthorized('Your Google email address is not verified.');
  }
  const email = profile.email.toLowerCase();

  let user = await userRepo.findByGoogleId(profile.sub);
  if (!user) {
    const existing = await userRepo.findByEmail(email);
    if (existing && existing.role !== 'customer') {
      throw AppError.forbidden('This email belongs to a business account. Please sign in with your email and password.');
    }
    if (existing) {
      user = await userRepo.linkGoogle(existing.id, profile.sub, profile.picture || null);
    } else {
      user = await userRepo.create(null, {
        name: (profile.name || email.split('@')[0]).slice(0, 100),
        email,
        role: 'customer',
        googleId: profile.sub,
        avatarUrl: profile.picture || null,
      });
    }
  }
  if (user.role !== 'customer') throw AppError.forbidden('Google sign-in is available for customer accounts only.');
  return buildSession(user);
}

/** The signed-in user (and business for owners), e.g. to restore a session. */
async function me(userId) {
  const user = await userRepo.findById(userId);
  if (!user) throw AppError.unauthorized('Account no longer exists.');
  if (user.role === 'customer') return { user: publicUser(user, await userRepo.findLatestPhone(user.id)), business: null };
  const business = await businessRepo.findByOwnerId(user.id);
  return {
    user: publicUser(user),
    business: publicBusiness(business),
  };
}

/**
 * Changes the signed-in user's password. Accounts without a local password (Google sign-up) may set one
 * without a current password; everyone else must prove the current one.
 */
async function changePassword(userId, input) {
  const v = new Validator();
  const newPassword = v.password(input.newPassword, 'newPassword');
  v.throwIfInvalid();

  const user = await userRepo.findAuthById(userId);
  if (!user) throw AppError.unauthorized('Account no longer exists.');
  if (user.password_hash) {
    const current = typeof input.currentPassword === 'string' ? input.currentPassword : '';
    if (!current || !(await bcrypt.compare(current, user.password_hash))) {
      throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }
  }
  await userRepo.updatePasswordHash(null, user.id, await bcrypt.hash(newPassword, env.bcryptSaltRounds));
  return { message: 'Password updated.' };
}

/**
 * Starts a password reset. The response is identical for known and unknown emails (no account enumeration).
 * There is no SMTP: outside production the reset link is returned as `demoResetUrl` (sandbox convenience).
 */
async function forgotPassword(input) {
  const v = new Validator();
  const email = v.email(input.email);
  v.throwIfInvalid();

  const response = { message: 'If an account exists for this email, a password reset link has been sent.' };
  const user = await userRepo.findByEmail(email);
  if (!user) return response;

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MIN * 60 * 1000);
  await resetRepo.create(null, user.id, sha256(token), expiresAt);
  if (env.nodeEnv !== 'production') response.demoResetUrl = `/reset-password?token=${token}`;
  return response;
}

/** Completes a reset: validates the token, sets the new password and burns the token in one transaction. */
async function resetPassword(input) {
  const v = new Validator();
  const newPassword = v.password(input.newPassword, 'newPassword');
  v.throwIfInvalid();
  const invalid = () => new AppError(400, 'INVALID_OR_EXPIRED_RESET_TOKEN', 'This reset link is invalid or has expired.');
  if (typeof input.token !== 'string' || !input.token) throw invalid();

  const passwordHash = await bcrypt.hash(newPassword, env.bcryptSaltRounds);
  await withTransaction(async (client) => {
    const row = await resetRepo.lockValidByHash(client, sha256(input.token));
    if (!row) throw invalid();
    await userRepo.updatePasswordHash(client, row.user_id, passwordHash);
    await resetRepo.markUsed(client, row.id);
  });
  return { message: 'Password has been reset. You can now sign in.' };
}

module.exports = { register, registerCustomer, login, googleLogin, me, changePassword, forgotPassword, resetPassword };
