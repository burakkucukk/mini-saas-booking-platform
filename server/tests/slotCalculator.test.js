const { calculateSlots, freeStaffIds } = require('../src/services/slotCalculator');

const hours = { startTime: '09:00', endTime: '12:00', breakStart: '10:30', breakEnd: '11:00' };
const free = (id) => ({ id, isOff: false, busy: [] });

describe('calculateSlots (30-minute grid)', () => {
  test('offers 30-minute steps and skips the break', () => {
    expect(calculateSlots(hours, 30, [free(1)])).toEqual(['09:00', '09:30', '10:00', '11:00', '11:30']);
  });

  test('drops starts whose duration does not fit before the break or closing time', () => {
    expect(calculateSlots(hours, 60, [free(1)])).toEqual(['09:00', '09:30', '11:00']);
  });

  test('returns nothing for a closed day or an impossible duration', () => {
    expect(calculateSlots(null, 30, [free(1)])).toEqual([]);
    expect(calculateSlots(hours, 240, [free(1)])).toEqual([]);
  });

  test('a specific staff member only loses their own busy slots', () => {
    const staff = [{ id: 1, busy: [{ startMin: 540, endMin: 570 }] }, free(2)];
    expect(calculateSlots(hours, 30, staff, { staffId: 1 })).not.toContain('09:00');
    expect(calculateSlots(hours, 30, staff, { staffId: 2 })).toContain('09:00');
  });

  test('"Any Available" keeps a slot while at least one member is free', () => {
    const busy = [{ startMin: 540, endMin: 570 }];
    expect(calculateSlots(hours, 30, [{ id: 1, busy }, free(2)])).toContain('09:00');
    expect(calculateSlots(hours, 30, [{ id: 1, busy }, { id: 2, busy }])).not.toContain('09:00');
  });

  test('staff on a day off never offer slots; business-wide closure removes everything', () => {
    expect(calculateSlots(hours, 30, [{ id: 1, isOff: true }], { staffId: 1 })).toEqual([]);
    expect(calculateSlots(hours, 30, [{ id: 1, isOff: true }, free(2)])).toContain('09:00');
    expect(calculateSlots(hours, 30, [{ id: 1, isOff: true }, { id: 2, isOff: true }])).toEqual([]);
  });

  test('earliestMin hides slots that already started', () => {
    expect(calculateSlots(hours, 30, [free(1)], { earliestMin: 601 })).toEqual(['11:00', '11:30']);
  });
});

describe('freeStaffIds', () => {
  test('lists free members in order and honours a specific choice', () => {
    const staff = [{ id: 7, busy: [{ startMin: 540, endMin: 570 }] }, free(3), free(9)];
    expect(freeStaffIds(hours, 540, 30, staff)).toEqual([3, 9]);
    expect(freeStaffIds(hours, 540, 30, staff, 7)).toEqual([]);
    expect(freeStaffIds(hours, 540, 30, staff, 9)).toEqual([9]);
  });

  test('rejects times outside working hours', () => {
    expect(freeStaffIds(hours, 480, 30, [free(1)])).toEqual([]);
    expect(freeStaffIds(hours, 690, 60, [free(1)])).toEqual([]);
  });
});
