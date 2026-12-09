// End-to-end API tests for Phase 8 (in-app notifications). They run against the real Express app and the local
// PostgreSQL database, so run `npm run db:reset` once before `npm test` (barber@demo.com / dietitian@demo.com are used).
// Every row created here is removed again in afterAll.
const http = require('http');
const app = require('../src/app');
const { pool } = require('../src/config/db');

const RUN = Date.now();
const PASSWORD = 'Test1234!';
const GUEST_NAME = 'Notif Guest';
const SLUG = 'classic-cuts';

let server;
let base;
let owner;
let otherOwner;
let customerA;
let customerB;
let service;
let staffId;
let freeDays;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const dateStr = (offsetDays) =>
  new Date(Date.now() + offsetDays * 86400000).toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });

const register = (n) =>
  call('POST', '/auth/customer/register', { body: { name: `Notif Customer ${n}`, email: `notif-${RUN}-${n}@test.local`, password: PASSWORD } });

const inbox = async (user, query = '') => (await call('GET', `/notifications${query}`, { token: user.token })).body;
const latest = async (user, type) => (await inbox(user)).notifications.find((n) => n.type === type);

const book = (token, date, time, body = {}) =>
  call('POST', `/public/${SLUG}/appointments`, {
    token,
    body: { serviceId: service.id, staffId, date, time, clientName: GUEST_NAME, clientPhone: '+905559990002', ...body },
  });

async function findFreeDays(count) {
  const found = [];
  for (let offset = 40; offset < 140 && found.length < count; offset += 1) {
    const date = dateStr(offset);
    const { body } = await call('GET', `/public/${SLUG}/slots?date=${date}&serviceId=${service.id}&staffId=${staffId}`);
    if (body.slots.length >= 4) found.push({ date, slots: body.slots });
  }
  return found;
}

beforeAll(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  owner = (await call('POST', '/auth/login', { body: { email: 'barber@demo.com', password: 'Demo1234!' } })).body;
  otherOwner = (await call('POST', '/auth/login', { body: { email: 'dietitian@demo.com', password: 'Demo1234!' } })).body;
  customerA = (await register('a')).body;
  customerB = (await register('b')).body;

  const profile = (await call('GET', `/public/${SLUG}`)).body;
  service = profile.services.find((s) => s.durationMin === 30);
  staffId = profile.staff[0].id;
  freeDays = await findFreeDays(3);
});

afterAll(async () => {
  await pool.query(
    `DELETE FROM notifications WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'notif-%@test.local')
       OR (user_id = $1 AND (message LIKE '%${GUEST_NAME}%' OR message LIKE '%Notif Customer%'))`,
    [owner.user.id]
  );
  await pool.query(`DELETE FROM reviews WHERE customer_id IN (SELECT id FROM users WHERE email LIKE 'notif-%@test.local')`);
  await pool.query(
    `DELETE FROM appointments WHERE client_name = $1 OR customer_id IN (SELECT id FROM users WHERE email LIKE 'notif-%@test.local')`,
    [GUEST_NAME]
  );
  await pool.query("DELETE FROM users WHERE email LIKE 'notif-%@test.local'");
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

describe('notification endpoints require authentication', () => {
  it.each([
    ['GET', '/notifications'],
    ['PATCH', '/notifications/read-all'],
    ['PATCH', '/notifications/1/read'],
    ['DELETE', '/notifications/1'],
  ])('%s %s -> 401 without a token', async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
  });
});

describe('event hooks', () => {
  let appointmentId;
  let cancelAppointmentId;

  it('notifies the owner (and the linked customer) about a new booking', async () => {
    const before = (await inbox(owner)).unreadCount;
    const res = await book(customerA.token, freeDays[0].date, freeDays[0].slots[0]);
    expect(res.status).toBe(201);
    appointmentId = res.body.appointment.id;

    const ownerNote = await latest(owner, 'booking_created');
    expect(ownerNote.message).toMatch(/^New booking: Notif Guest booked .+ for /);
    expect(ownerNote.link).toBe('/dashboard/appointments');
    expect(ownerNote.isRead).toBe(false);
    expect((await inbox(owner)).unreadCount).toBe(before + 1);

    const customerNote = await latest(customerA, 'booking_created');
    expect(customerNote.message).toMatch(/^Booking confirmed at Classic Cuts Barbershop/);
    expect(customerNote.link).toBe('/my-appointments');
  });

  it('does not notify a customer for a guest booking, but still notifies the owner', async () => {
    const res = await book(undefined, freeDays[0].date, freeDays[0].slots[2]);
    expect(res.status).toBe(201);
    expect((await latest(owner, 'booking_created')).message).toContain(GUEST_NAME);
    expect((await inbox(customerB)).notifications).toHaveLength(0);
  });

  it('marks owner walk-in bookings distinctly', async () => {
    const res = await call('POST', '/business/appointments', {
      token: owner.token,
      body: { serviceId: service.id, staffId, date: freeDays[1].date, time: freeDays[1].slots[0], clientName: GUEST_NAME, clientPhone: '+905559990002' },
    });
    expect(res.status).toBe(201);
    const note = await latest(owner, 'booking_created');
    expect(note.title).toBe('Walk-in booking added');
    expect(note.message).toMatch(/^Walk-in: /);
  });

  it('notifies the owner when the customer reschedules', async () => {
    const res = await call('PATCH', `/customer/appointments/${appointmentId}/reschedule`, {
      token: customerA.token,
      body: { date: freeDays[1].date, time: freeDays[1].slots[3] },
    });
    expect(res.status).toBe(200);
    const note = await latest(owner, 'booking_rescheduled');
    expect(note.message).toMatch(/^Notif Guest rescheduled .+ to /);
    expect(note.link).toBe('/dashboard/appointments');
  });

  it('notifies the customer when the business changes the status', async () => {
    const cancelled = await call('PATCH', `/business/appointments/${appointmentId}/status`, { token: owner.token, body: { status: 'cancelled' } });
    expect(cancelled.status).toBe(200);
    expect((await latest(customerA, 'booking_status_changed')).message).toBe('Your appointment at Classic Cuts Barbershop was cancelled');

    await call('PATCH', `/business/appointments/${appointmentId}/status`, { token: owner.token, body: { status: 'confirmed' } });
    expect((await latest(customerA, 'booking_status_changed')).message).toBe('Your appointment at Classic Cuts Barbershop was restored');

    await call('PATCH', `/business/appointments/${appointmentId}/status`, { token: owner.token, body: { status: 'completed' } });
    const done = await latest(customerA, 'booking_status_changed');
    expect(done.message).toBe('Your visit at Classic Cuts Barbershop is complete — leave a verified review!');
    expect(done.link).toBe('/my-appointments?tab=past');
  });

  it('notifies the owner about a new verified review, and the customer about the reply', async () => {
    const review = await call('POST', '/customer/reviews', { token: customerA.token, body: { appointmentId, rating: 4, comment: 'Nice.' } });
    expect(review.status).toBe(201);
    const received = await latest(owner, 'review_received');
    expect(received.message).toBe('New 4★ verified review from Notif Customer a');
    expect(received.link).toBe('/dashboard/reviews');

    const reply = await call('PATCH', `/business/reviews/${review.body.review.id}/reply`, { token: owner.token, body: { reply: 'Thank you!' } });
    expect(reply.status).toBe(200);
    const replied = await latest(customerA, 'review_replied');
    expect(replied.message).toBe('Classic Cuts Barbershop replied to your review');
    expect(replied.link).toBe(`/book/${SLUG}#reviews`);
  });

  it('notifies the owner when a customer cancels', async () => {
    const res = await book(customerB.token, freeDays[2].date, freeDays[2].slots[0]);
    cancelAppointmentId = res.body.appointment.id;
    const cancel = await call('PATCH', `/customer/appointments/${cancelAppointmentId}/cancel`, { token: customerB.token });
    expect(cancel.status).toBe(200);
    expect((await latest(owner, 'booking_cancelled')).message).toMatch(/^Notif Guest cancelled their .+ booking/);
  });

  it('never breaks the main action when a notification fails (fail-safe)', async () => {
    const notificationService = require('../src/services/notificationService');
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const result = await notificationService.createNotification({ userId: owner.user.id, type: 'x'.repeat(200), title: 't', message: 'm' });
    expect(result).toBeNull();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('listing, read, read-all and delete', () => {
  it('lists newest first with a total unread count, honouring limit and unreadOnly', async () => {
    const all = await inbox(owner);
    expect(all.notifications.length).toBeGreaterThan(2);
    const times = all.notifications.map((n) => new Date(n.createdAt).getTime());
    expect([...times].sort((a, b) => b - a)).toEqual(times);

    const limited = await inbox(owner, '?limit=2');
    expect(limited.notifications).toHaveLength(2);
    expect(limited.unreadCount).toBe(all.unreadCount);

    const unread = await inbox(owner, '?unreadOnly=true&limit=50');
    expect(unread.notifications.every((n) => !n.isRead)).toBe(true);
  });

  it('marks one notification as read', async () => {
    const target = (await inbox(customerA, '?unreadOnly=true')).notifications[0];
    const before = (await inbox(customerA)).unreadCount;
    const res = await call('PATCH', `/notifications/${target.id}/read`, { token: customerA.token });
    expect(res.status).toBe(200);
    expect(res.body.notification.isRead).toBe(true);
    expect(res.body.unreadCount).toBe(before - 1);
  });

  it('isolates users: nobody can read, mark or delete another user notification (404)', async () => {
    const theirs = (await inbox(customerA)).notifications[0];
    expect((await call('PATCH', `/notifications/${theirs.id}/read`, { token: customerB.token })).status).toBe(404);
    expect((await call('PATCH', `/notifications/${theirs.id}/read`, { token: owner.token })).status).toBe(404);
    expect((await call('DELETE', `/notifications/${theirs.id}`, { token: customerB.token })).status).toBe(404);
    expect((await call('DELETE', `/notifications/${theirs.id}`, { token: otherOwner.token })).status).toBe(404);
    expect((await inbox(customerB)).notifications.some((n) => n.id === theirs.id)).toBe(false);
    expect((await inbox(customerA)).notifications.some((n) => n.id === theirs.id)).toBe(true);
  });

  it('answers 404 for unknown or malformed ids', async () => {
    expect((await call('PATCH', '/notifications/99999999/read', { token: owner.token })).status).toBe(404);
    expect((await call('DELETE', '/notifications/abc', { token: owner.token })).status).toBe(404);
  });

  it('read-all only touches the caller', async () => {
    const otherBefore = (await inbox(owner)).unreadCount;
    const res = await call('PATCH', '/notifications/read-all', { token: customerA.token });
    expect(res.status).toBe(200);
    expect(res.body.unreadCount).toBe(0);
    expect((await inbox(customerA)).unreadCount).toBe(0);
    expect((await inbox(owner)).unreadCount).toBe(otherBefore);
  });

  it('deletes an own notification', async () => {
    const target = (await inbox(customerA)).notifications[0];
    const res = await call('DELETE', `/notifications/${target.id}`, { token: customerA.token });
    expect(res.status).toBe(200);
    expect(res.body.deleted).toBe(true);
    expect((await call('DELETE', `/notifications/${target.id}`, { token: customerA.token })).status).toBe(404);
  });
});
