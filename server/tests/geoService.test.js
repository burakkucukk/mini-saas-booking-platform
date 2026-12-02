const { haversineKm, withDistances } = require('../src/services/geoService');

describe('haversineKm', () => {
  test('is zero for identical points', () => {
    expect(haversineKm(41.0082, 28.9784, 41.0082, 28.9784)).toBe(0);
  });

  test('Kadikoy to Besiktas is about 7-8 km', () => {
    const km = haversineKm(40.9877, 29.0279, 41.0422, 29.0083);
    expect(km).toBeGreaterThan(6);
    expect(km).toBeLessThan(8);
  });

  test('Istanbul to Ankara is about 350 km', () => {
    const km = haversineKm(41.0082, 28.9784, 39.9334, 32.8597);
    expect(km).toBeGreaterThan(340);
    expect(km).toBeLessThan(360);
  });

  test('is symmetric', () => {
    expect(haversineKm(40.9, 29.0, 41.1, 28.9)).toBeCloseTo(haversineKm(41.1, 28.9, 40.9, 29.0), 10);
  });

  test('one degree of latitude is about 111 km', () => {
    expect(haversineKm(0, 0, 1, 0)).toBeCloseTo(111.19, 1);
  });
});

describe('withDistances', () => {
  const items = [
    { name: 'A', latitude: 40.9877, longitude: 29.0279 },
    { name: 'B', latitude: null, longitude: null },
    { name: 'C', latitude: '41.0422', longitude: '29.0083' },
  ];

  test('adds rounded distances and skips items without coordinates', () => {
    const [a, b, c] = withDistances(items, { lat: 40.9877, lng: 29.0279 });
    expect(a.distanceKm).toBe(0);
    expect(b.distanceKm).toBeNull();
    expect(c.distanceKm).toBeGreaterThan(6);
    expect(Number.isInteger(c.distanceKm * 10)).toBe(true);
  });

  test('returns null distances without an origin', () => {
    expect(withDistances(items, null).every((i) => i.distanceKm === null)).toBe(true);
  });
});
