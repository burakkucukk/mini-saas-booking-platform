const { canModifyAppointment, MIN_NOTICE_MINUTES } = require('../src/services/policyService');

const NOW = new Date('2026-06-10T10:00:00.000Z');
const inMinutes = (min) => new Date(NOW.getTime() + min * 60000);
const appointment = (min, status = 'confirmed') => ({ status, startAt: inMinutes(min) });

describe('canModifyAppointment (2-hour rule)', () => {
  it('uses a 120 minute notice window', () => {
    expect(MIN_NOTICE_MINUTES).toBe(120);
  });

  it('rejects an appointment starting in 119 minutes', () => {
    expect(canModifyAppointment(appointment(119), NOW)).toBe(false);
  });

  it('allows an appointment starting in exactly 120 minutes', () => {
    expect(canModifyAppointment(appointment(120), NOW)).toBe(true);
  });

  it('allows an appointment starting in 121 minutes', () => {
    expect(canModifyAppointment(appointment(121), NOW)).toBe(true);
  });

  it('allows an appointment days away', () => {
    expect(canModifyAppointment(appointment(60 * 24 * 5), NOW)).toBe(true);
  });

  it('rejects an appointment that is already in progress or in the past', () => {
    expect(canModifyAppointment(appointment(0), NOW)).toBe(false);
    expect(canModifyAppointment(appointment(-30), NOW)).toBe(false);
    expect(canModifyAppointment(appointment(-60 * 24 * 3), NOW)).toBe(false);
  });

  it.each(['cancelled', 'completed', 'no_show'])('rejects a %s appointment even when it is far in the future', (status) => {
    expect(canModifyAppointment(appointment(60 * 48, status), NOW)).toBe(false);
  });

  it('accepts ISO strings and timestamps as start values', () => {
    expect(canModifyAppointment({ status: 'confirmed', startAt: inMinutes(300).toISOString() }, NOW)).toBe(true);
    expect(canModifyAppointment({ status: 'confirmed', startAt: inMinutes(30).getTime() }, NOW)).toBe(false);
  });

  it('rejects missing or invalid input', () => {
    expect(canModifyAppointment(null, NOW)).toBe(false);
    expect(canModifyAppointment({ status: 'confirmed', startAt: 'not-a-date' }, NOW)).toBe(false);
  });

  it('defaults "now" to the current time', () => {
    expect(canModifyAppointment({ status: 'confirmed', startAt: new Date(Date.now() + 3 * 3600000) })).toBe(true);
    expect(canModifyAppointment({ status: 'confirmed', startAt: new Date(Date.now() + 60000) })).toBe(false);
  });
});
