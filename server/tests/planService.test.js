const { PLAN_LIMITS, isValidPlan, getLimits, limitFor, isLimitReached, checkPlanChange } = require('../src/services/planService');

describe('PLAN_LIMITS', () => {
  test('free allows 2 staff and 5 services at $0', () => {
    expect(PLAN_LIMITS.free).toEqual({ staff: 2, services: 5, priceCents: 0, currency: 'TRY' });
  });

  test('pro is unlimited at ₺990', () => {
    expect(PLAN_LIMITS.pro).toEqual({ staff: null, services: null, priceCents: 99000, currency: 'TRY' });
  });
});

describe('isValidPlan / getLimits', () => {
  test('accepts only free and pro', () => {
    expect(isValidPlan('free')).toBe(true);
    expect(isValidPlan('pro')).toBe(true);
    expect(isValidPlan('enterprise')).toBe(false);
    expect(isValidPlan(undefined)).toBe(false);
  });

  test('unknown plans fall back to the free limits', () => {
    expect(getLimits('mystery')).toBe(PLAN_LIMITS.free);
    expect(limitFor('pro', 'staff')).toBeNull();
  });
});

describe('isLimitReached (free plan)', () => {
  test.each([
    ['staff', 0, false],
    ['staff', 1, false],
    ['staff', 2, true], // 2 used of 2: the 3rd is refused
    ['staff', 3, true],
    ['services', 4, false],
    ['services', 5, true], // 5 used of 5: the 6th is refused
    ['services', 9, true],
  ])('%s used=%i -> %s', (resource, used, expected) => {
    expect(isLimitReached('free', resource, used)).toBe(expected);
  });
});

describe('isLimitReached (pro plan)', () => {
  test('never reaches a limit', () => {
    expect(isLimitReached('pro', 'staff', 500)).toBe(false);
    expect(isLimitReached('pro', 'services', 10000)).toBe(false);
  });
});

describe('checkPlanChange', () => {
  test('pro -> free is allowed exactly at the free limits', () => {
    expect(checkPlanChange('free', { staff: 2, services: 5 })).toEqual({ ok: true, violations: [] });
  });

  test('pro -> free reports every exceeded resource', () => {
    const result = checkPlanChange('free', { staff: 3, services: 6 });
    expect(result.ok).toBe(false);
    expect(result.violations).toEqual([
      { resource: 'staff', used: 3, limit: 2 },
      { resource: 'services', used: 6, limit: 5 },
    ]);
  });

  test('only the exceeded resource is reported', () => {
    expect(checkPlanChange('free', { staff: 1, services: 8 }).violations).toEqual([{ resource: 'services', used: 8, limit: 5 }]);
  });

  test('anything can move to pro', () => {
    expect(checkPlanChange('pro', { staff: 99, services: 99 }).ok).toBe(true);
  });
});
