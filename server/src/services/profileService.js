const fs = require('fs/promises');
const path = require('path');
const AppError = require('../utils/AppError');
const { Validator } = require('../utils/validators');
const businessRepo = require('../repositories/businessRepository');
const { CATEGORIES } = require('./exploreService');
const photoRepo = require('../repositories/photoRepository');
const { UPLOADS_DIR, MAX_GALLERY_PHOTOS } = require('../middleware/upload');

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

/** Profile plus its ordered gallery. */
async function withPhotos(profile) {
  return { ...profile, photos: await photoRepo.listByBusiness(profile.id) };
}

const getProfile = async (businessId) => withPhotos(await requireProfile(businessId));

async function updateProfile(businessId, input) {
  const profile = await businessRepo.updateProfile(businessId, parseProfile(input));
  if (!profile) throw AppError.notFound('Business not found.');
  return withPhotos(profile);
}

/** Legacy single-cover upload: replaces the current cover photo of the gallery. */
async function setCover(businessId, file) {
  if (!file) throw AppError.badRequest('Choose an image file to upload.', { cover: 'Image file is required.' });
  const url = `/uploads/covers/${file.filename}`;
  try {
    await removeLocalFile(await photoRepo.replaceCover(businessId, url));
  } catch (err) {
    await removeLocalFile(url);
    throw err;
  }
  return getProfile(businessId);
}

async function removeCover(businessId) {
  await removeLocalFile(await photoRepo.replaceCover(businessId, null));
  return getProfile(businessId);
}

/** Uploads 1..6 gallery photos; the files are deleted again when the 6-photo cap would be exceeded. */
async function addPhotos(businessId, files) {
  if (!files || files.length === 0) throw AppError.badRequest('Choose at least one image to upload.', { photos: 'Image file is required.' });
  const urls = files.map((f) => `/uploads/covers/${f.filename}`);
  let photos;
  try {
    photos = await photoRepo.addMany(businessId, urls, MAX_GALLERY_PHOTOS);
  } catch (err) {
    await Promise.all(urls.map(removeLocalFile));
    throw err;
  }
  if (!photos) {
    await Promise.all(urls.map(removeLocalFile));
    throw new AppError(400, 'GALLERY_LIMIT_REACHED', `A gallery can hold at most ${MAX_GALLERY_PHOTOS} photos.`);
  }
  return getProfile(businessId);
}

async function setPhotoCover(businessId, photoId) {
  if (!(await photoRepo.makeCover(businessId, photoId))) throw AppError.notFound('Photo not found.');
  return getProfile(businessId);
}

/** Re-orders the whole gallery; the ids must be exactly this business's photos. */
async function reorderPhotos(businessId, photoIds) {
  if (!Array.isArray(photoIds) || !photoIds.every((id) => Number.isInteger(id) && id > 0)) {
    throw AppError.badRequest('photoIds must be an array of photo ids.', { photoIds: 'Array of photo ids is required.' });
  }
  if (!(await photoRepo.reorder(businessId, photoIds))) {
    throw new AppError(400, 'INVALID_PHOTO_ORDER', 'photoIds must list every photo of your gallery exactly once.', { photoIds: 'Must match your gallery photos.' });
  }
  return getProfile(businessId);
}

async function removePhoto(businessId, photoId) {
  const result = await photoRepo.remove(businessId, photoId);
  if (!result) throw AppError.notFound('Photo not found.');
  await removeLocalFile(result.removedUrl);
  return getProfile(businessId);
}

module.exports = { getProfile, updateProfile, setCover, removeCover, addPhotos, setPhotoCover, reorderPhotos, removePhoto };
