const fs = require('fs/promises');
const path = require('path');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const businessRepo = require('../repositories/businessRepository');
const { CATEGORIES } = require('./exploreService');
const { UPLOADS_DIR } = require('../middleware/upload');

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const LOCAL_COVER_RE = /^\/uploads\/covers\/[\w.-]+$/;

function optionalCoord(value, field, limit, v) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > limit) {
    v.fail(field, `${field === 'latitude' ? 'Latitude' : 'Longitude'} must be between -${limit} and ${limit}.`);
  }
  return n;
}

function parseProfile(input) {
  const v = new Validator();
  const text = (value, field, max) => {
    const s = typeof value === 'string' ? value.trim() : '';
    if (s.length > max) v.fail(field, `${field} must be at most ${max} characters.`);
    return s || null;
  };
  const data = {
    name: v.string(input.name, 'name', { min: 2, max: 150, label: 'Business name' }),
    category: CATEGORIES.includes(input.category) ? input.category : null,
    address: text(input.address, 'address', 300),
    phone: text(input.phone, 'phone', 30),
    bio: text(input.bio, 'bio', 1000),
    latitude: optionalCoord(input.latitude, 'latitude', 90, v),
    longitude: optionalCoord(input.longitude, 'longitude', 180, v),
    accentColor: typeof input.accentColor === 'string' ? input.accentColor.trim().toLowerCase() : '',
  };
  if (!data.category) v.fail('category', `Category must be one of: ${CATEGORIES.join(', ')}.`);
  if (!HEX_RE.test(data.accentColor)) v.fail('accentColor', 'Accent colour must be a hex value like #4f46e5.');
  if ((data.latitude === null) !== (data.longitude === null)) v.fail('latitude', 'Set both latitude and longitude, or neither.');
  v.throwIfInvalid();
  return data;
}

/** Deletes a previously uploaded local cover file. Only files directly inside uploads/covers/ are ever touched. */
async function removeLocalFile(url) {
  if (!url || !LOCAL_COVER_RE.test(url)) return;
  await fs.unlink(path.join(UPLOADS_DIR, path.basename(url))).catch(() => {});
}

async function requireProfile(businessId) {
  const profile = await businessRepo.findById(businessId);
  if (!profile) throw AppError.notFound('Business not found.');
  return profile;
}

const getProfile = (businessId) => requireProfile(businessId);

async function updateProfile(businessId, input) {
  const profile = await businessRepo.updateProfile(businessId, parseProfile(input));
  if (!profile) throw AppError.notFound('Business not found.');
  return profile;
}

async function setCover(businessId, file) {
  if (!file) throw AppError.badRequest('Choose an image file to upload.', { cover: 'Image file is required.' });
  const url = `/uploads/covers/${file.filename}`;
  try {
    const previous = await requireProfile(businessId);
    await businessRepo.setCoverImage(businessId, url);
    await removeLocalFile(previous.coverImageUrl);
  } catch (err) {
    await removeLocalFile(url);
    throw err;
  }
  return requireProfile(businessId);
}

async function removeCover(businessId) {
  const previous = await requireProfile(businessId);
  await businessRepo.setCoverImage(businessId, null);
  await removeLocalFile(previous.coverImageUrl);
  return requireProfile(businessId);
}

module.exports = { getProfile, updateProfile, setCover, removeCover };
