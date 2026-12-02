const AppError = require('../utils/AppError');
const businessRepo = require('../repositories/businessRepository');
const { withDistances } = require('./geoService');

const CATEGORIES = ['barber', 'clinic', 'dietitian', 'tailor', 'beauty', 'other'];
const SORTS = ['nearest', 'rating', 'name'];

function parseCoord(value, name, limit) {
  if (value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > limit) throw AppError.badRequest(`${name} is not a valid coordinate.`);
  return n;
}

/** Public explore list: search, category filter, Haversine distance and sorting. */
async function listBusinesses({ search, category, lat, lng, sort } = {}) {
  const latitude = parseCoord(lat, 'lat', 90);
  const longitude = parseCoord(lng, 'lng', 180);
  if ((latitude === null) !== (longitude === null)) throw AppError.badRequest('lat and lng must be sent together.');
  if (category && category !== 'all' && !CATEGORIES.includes(category)) throw AppError.badRequest('Unknown category.');
  if (sort && !SORTS.includes(sort)) throw AppError.badRequest('Unknown sort option.');

  const term = typeof search === 'string' ? search.trim().toLowerCase() : '';
  let items = await businessRepo.listForExplore();

  if (category && category !== 'all') items = items.filter((b) => b.category === category);
  if (term) {
    items = items.filter(
      (b) =>
        b.name.toLowerCase().includes(term) ||
        (b.address || '').toLowerCase().includes(term) ||
        b.serviceTitles.some((t) => t.toLowerCase().includes(term))
    );
  }

  const origin = latitude === null ? null : { lat: latitude, lng: longitude };
  items = withDistances(items, origin);

  const byName = (a, b) => a.name.localeCompare(b.name);
  const mode = sort || (origin ? 'nearest' : 'name');
  if (mode === 'nearest' && origin) {
    items.sort((a, b) => (a.rawKm ?? Infinity) - (b.rawKm ?? Infinity) || byName(a, b));
  } else if (mode === 'rating') {
    items.sort((a, b) => (b.avgRating ?? -1) - (a.avgRating ?? -1) || b.reviewCount - a.reviewCount || byName(a, b));
  } else {
    items.sort(byName);
  }

  return { businesses: items.map(({ id, serviceTitles, rawKm, ...business }) => business) };
}

module.exports = { listBusinesses, CATEGORIES };
