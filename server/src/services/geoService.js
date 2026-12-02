const EARTH_RADIUS_KM = 6371;
const toRad = (deg) => (deg * Math.PI) / 180;

/** Great-circle distance between two coordinates in kilometres (Haversine formula). Pure function. */
function haversineKm(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

const hasValue = (n) => n !== null && n !== undefined;

/**
 * Adds `distanceKm` (1 decimal, null without coordinates) and the unrounded `rawKm` (for stable sorting)
 * to every item that has latitude/longitude. `origin` is { lat, lng } or null.
 */
function withDistances(items, origin) {
  return items.map((item) => {
    const located = origin && hasValue(item.latitude) && hasValue(item.longitude);
    const rawKm = located ? haversineKm(origin.lat, origin.lng, Number(item.latitude), Number(item.longitude)) : null;
    return { ...item, distanceKm: rawKm === null ? null : Math.round(rawKm * 10) / 10, rawKm };
  });
}

module.exports = { haversineKm, withDistances };
