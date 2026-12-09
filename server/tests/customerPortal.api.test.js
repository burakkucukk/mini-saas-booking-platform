// End-to-end API tests for Phase 7. They run against the real Express app and the local PostgreSQL database,
// so run `npm run db:reset` once before `npm test` (the demo businesses barber@demo.com / dietitian@demo.com are used).
// Every row created here is removed again in afterAll.
const http = require('http');
const app = require('../src/app');
const { pool } = require('../src/config/db');

const RUN = Date.now();
const PASSWORD = 'Test1234!';
const GUEST_PHONE = '+905559990001';
const SLUG = 'classic-cuts';

let server;
let base;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const dateStr = (offsetDays) => {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
};

const register = (n) =>
  call('POST', '/auth/customer/register', { body: { name: `E2E Customer ${n}`, email: `e2e-${RUN}-${n}@test.local`, password: PASSWORD } });

let owner;
let otherOwner;
let customerA;
let customerB;
let service;
let staffId;
let freeDays; // [{ date, slots }]

async function findFreeDays(count) {
  const found = [];
  for (let offset = 40; offset < 140 && found.length < count; offset += 1) {
    const date = dateStr(offset);
    const { body } = await call('GET', `/public/${SLUG}/slots?date=${date}&serviceId=${service.id}&staffId=${staffId}`);
    if (body.slots.length >= 4) found.push({ date, slots: body.slots });
  }
  return found;
}

const book = (token, date, time, extra = {}) =>
  call('POST', `/public/${SLUG}/appointments`, {
    token,
    body: { serviceId: service.id, staffId, date, time, clientName: 'E2E Guest', clientPhone: GUEST_PHONE, ...extra },
  });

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
  // Owner-side notifications (e.g. "E2E Guest booked ...") are not tied to the test users, so match by wording.
  await pool.query(
    "DELETE FROM notifications WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'e2e-%@test.local') OR message LIKE '%E2E Customer%' OR message LIKE '%E2E Guest%' OR message LIKE '%E2E %.%'"
  );
  await pool.query("DELETE FROM appointments WHERE client_name = 'E2E Guest' OR customer_id IN (SELECT id FROM users WHERE email LIKE 'e2e-%@test.local')");
  await pool.query("DELETE FROM users WHERE email LIKE 'e2e-%@test.local'");
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

describe('customer authentication', () => {
  it('registers a customer without creating a business', () => {
    expect(customerA.user).toMatchObject({ role: 'customer', name: 'E2E Customer a' });
    expect(customerA.business).toBeNull();
    expect(customerA.token).toEqual(expect.any(String));
    expect(customerA.user.passwordHash).toBeUndefined();
  });

  it('rejects a duplicate email with 409 EMAIL_TAKEN', async () => {
    const res = await register('a');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('validates name, password and the optional phone', async () => {
    const res = await call('POST', '/auth/customer/register', { body: { name: 'A', email: 'nope', password: 'short', phone: '12345' } });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details)).toEqual(expect.arrayContaining(['name', 'email', 'password', 'phone']));
  });

  it('accepts a valid Turkish mobile number', async () => {
    const res = await call('POST', '/auth/customer/register', {
      body: { name: 'E2E Phone', email: `e2e-${RUN}-phone@test.local`, password: PASSWORD, phone: '0532 123 45 67' },
    });
    expect(res.status).toBe(201);
  });

  it('logs a customer in through the shared login endpoint', async () => {
    const res = await call('POST', '/auth/login', { body: { email: `e2e-${RUN}-a@test.local`, password: PASSWORD } });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('customer');
    expect(res.body.business).toBeNull();
  });

  it('still logs owners in with their business', () => {
    expect(owner.user.role).toBe('owner');
    expect(owner.business.slug).toBe(SLUG);
  });

  it('rejects a wrong password with 401', async () => {
    const res = await call('POST', '/auth/login', { body: { email: `e2e-${RUN}-a@test.local`, password: 'WrongPass1!' } });
    expect(res.status).toBe(401);
  });

  it('serves /auth/me for both roles', async () => {
    const customer = await call('GET', '/auth/me', { token: customerA.token });
    expect(customer.body.user.role).toBe('customer');
    expect(customer.body.business).toBeNull();
    const biz = await call('GET', '/auth/me', { token: owner.token });
    expect(biz.body.user.role).toBe('owner');
    expect(biz.body.business.slug).toBe(SLUG);
    expect((await call('GET', '/auth/me')).status).toBe(401);
  });

  it('requires a credential for Google sign-in and rejects a forged token', async () => {
    expect((await call('POST', '/auth/google', { body: {} })).status).toBe(400);
    const forged = await call('POST', '/auth/google', { body: { credential: 'not.a.jwt' } });
    expect([401, 503]).toContain(forged.status);
  });
});

describe('role based access control', () => {
  it('blocks a customer token on /api/business/* with 403', async () => {
    for (const path of ['/business/schedule', '/business/services', '/business/appointments', '/business/reviews']) {
      const res = await call('GET', path, { token: customerA.token });
      expect(res.status).toBe(403);
    }
  });

  it('blocks an owner token on /api/customer/* with 403', async () => {
    expect((await call('GET', '/customer/appointments', { token: owner.token })).status).toBe(403);
    expect((await call('GET', '/customer/favorites', { token: owner.token })).status).toBe(403);
  });

  it('requires authentication on /api/customer/*', async () => {
    expect((await call('GET', '/customer/appointments')).status).toBe(401);
  });
});

describe('booking as guest and as customer', () => {
  it('keeps guest booking working and leaves customer_id empty', async () => {
    expect(freeDays.length).toBeGreaterThanOrEqual(3);
    const { date, slots } = freeDays[2];
    const res = await book(undefined, date, slots[slots.length - 1]);
    expect(res.status).toBe(201);
    const { rows } = await pool.query('SELECT customer_id FROM appointments WHERE id = $1', [res.body.appointment.id]);
    expect(rows[0].customer_id).toBeNull();
  });

  it('links the appointment to the customer when a customer token is sent', async () => {
    const { date, slots } = freeDays[0];
    const res = await book(customerA.token, date, slots[0], { clientName: 'E2E Customer a' });
    expect(res.status).toBe(201);
    const list = await call('GET', '/customer/appointments', { token: customerA.token });
    expect(list.body.appointments.map((a) => a.id)).toContain(res.body.appointment.id);
    // ...and another customer never sees it.
    const other = await call('GET', '/customer/appointments', { token: customerB.token });
    expect(other.body.appointments.map((a) => a.id)).not.toContain(res.body.appointment.id);
  });

  it('ignores an invalid token instead of blocking the guest', async () => {
    const { date, slots } = freeDays[2];
    const res = await book('garbage.token.value', date, slots[0]);
    expect(res.status).toBe(201);
  });
});

describe('2-hour rule, cancel and atomic reschedule', () => {
  let upcoming;

  beforeAll(async () => {
    const list = await call('GET', '/customer/appointments', { token: customerA.token });
    upcoming = list.body.appointments.find((a) => a.status === 'confirmed');
  });

  it('flags a far-away appointment as cancellable and reschedulable', () => {
    expect(upcoming.canCancel).toBe(true);
    expect(upcoming.canReschedule).toBe(true);
    expect(upcoming.business.slug).toBe(SLUG);
  });

  it('refuses to cancel or reschedule an appointment starting in less than 2 hours (422)', async () => {
    const { rows } = await pool.query(
      `INSERT INTO appointments (business_id, service_id, staff_id, customer_id, client_name, client_phone, start_at, end_at, status, price_snapshot)
       SELECT business_id, id, $2, $3, 'E2E Guest', $4, NOW() + interval '90 minutes', NOW() + interval '120 minutes', 'confirmed', price
       FROM services WHERE id = $1 RETURNING id`,
      [service.id, staffId, customerA.user.id, GUEST_PHONE]
    );
    const id = rows[0].id;

    const list = await call('GET', '/customer/appointments', { token: customerA.token });
    const soon = list.body.appointments.find((a) => a.id === id);
    expect(soon.canCancel).toBe(false);
    expect(soon.canReschedule).toBe(false);

    const cancel = await call('PATCH', `/customer/appointments/${id}/cancel`, { token: customerA.token });
    expect(cancel.status).toBe(422);
    expect(cancel.body.error.code).toBe('CANCELLATION_WINDOW_PASSED');

    const { date, slots } = freeDays[1];
    const move = await call('PATCH', `/customer/appointments/${id}/reschedule`, { token: customerA.token, body: { date, time: slots[0] } });
    expect(move.status).toBe(422);
    expect(move.body.error.code).toBe('RESCHEDULE_WINDOW_PASSED');
  });

  it('does not let another customer touch the appointment (404)', async () => {
    const res = await call('PATCH', `/customer/appointments/${upcoming.id}/cancel`, { token: customerB.token });
    expect(res.status).toBe(404);
  });

  it('returns 409 SLOT_TAKEN when rescheduling onto a booked slot', async () => {
    const { date, slots } = freeDays[1];
    const blocker = await book(undefined, date, slots[1]);
    expect(blocker.status).toBe(201);
    const res = await call('PATCH', `/customer/appointments/${upcoming.id}/reschedule`, {
      token: customerA.token,
      body: { date, time: slots[1], staffId },
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SLOT_TAKEN');
    // The appointment stays where it was.
    const list = await call('GET', '/customer/appointments', { token: customerA.token });
    const unchanged = list.body.appointments.find((a) => a.id === upcoming.id);
    expect(unchanged.date).toBe(upcoming.date);
    expect(unchanged.startTime).toBe(upcoming.startTime);
  });

  it('reschedules atomically: the old slot opens up and the new slot is locked', async () => {
    const { date, slots } = freeDays[1];
    const target = slots[2];
    const res = await call('PATCH', `/customer/appointments/${upcoming.id}/reschedule`, {
      token: customerA.token,
      body: { date, time: target, staffId },
    });
    expect(res.status).toBe(200);
    expect(res.body.appointment).toMatchObject({ id: upcoming.id, date, startTime: target, status: 'confirmed' });

    const oldSlots = (await call('GET', `/public/${SLUG}/slots?date=${upcoming.date}&serviceId=${service.id}&staffId=${staffId}`)).body.slots;
    expect(oldSlots).toContain(upcoming.startTime);
    const newSlots = (await call('GET', `/public/${SLUG}/slots?date=${date}&serviceId=${service.id}&staffId=${staffId}`)).body.slots;
    expect(newSlots).not.toContain(target);

    // The freed slot can be booked by somebody else right away.
    expect((await book(undefined, upcoming.date, upcoming.startTime)).status).toBe(201);
  });

  it('cancels a far-away appointment and frees the slot', async () => {
    const res = await call('PATCH', `/customer/appointments/${upcoming.id}/cancel`, { token: customerA.token });
    expect(res.status).toBe(200);
    expect(res.body.appointment.status).toBe('cancelled');
    expect(res.body.appointment.canCancel).toBe(false);

    const again = await call('PATCH', `/customer/appointments/${upcoming.id}/cancel`, { token: customerA.token });
    expect(again.status).toBe(409);
  });
});

describe('verified reviews', () => {
  let appointmentId;
  let reviewId;

  beforeAll(async () => {
    const { date, slots } = freeDays[0];
    const res = await book(customerB.token, date, slots[3], { clientName: 'E2E Customer b' });
    appointmentId = res.body.appointment.id;
  });

  it('refuses a review for a confirmed appointment (403)', async () => {
    const res = await call('POST', '/customer/reviews', { token: customerB.token, body: { appointmentId, rating: 5, comment: 'Too early' } });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('REVIEW_REQUIRES_COMPLETED');
  });

  it('accepts the first review of a completed appointment (201) and rejects the second (409)', async () => {
    const done = await call('PATCH', `/business/appointments/${appointmentId}/status`, { token: owner.token, body: { status: 'completed' } });
    expect(done.status).toBe(200);

    expect((await call('POST', '/customer/reviews', { token: customerB.token, body: { appointmentId, rating: 9 } })).status).toBe(400);

    const first = await call('POST', '/customer/reviews', { token: customerB.token, body: { appointmentId, rating: 4, comment: 'Solid haircut.' } });
    expect(first.status).toBe(201);
    expect(first.body.review).toMatchObject({ rating: 4, comment: 'Solid haircut.', verified: true });
    reviewId = first.body.review.id;

    const second = await call('POST', '/customer/reviews', { token: customerB.token, body: { appointmentId, rating: 5 } });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('ALREADY_REVIEWED');
  });

  it('refuses a review from a customer who does not own the appointment (404)', async () => {
    const res = await call('POST', '/customer/reviews', { token: customerA.token, body: { appointmentId, rating: 5 } });
    expect(res.status).toBe(404);
  });

  it('marks the appointment as reviewed in the customer list', async () => {
    const list = await call('GET', '/customer/appointments', { token: customerB.token });
    expect(list.body.appointments.find((a) => a.id === appointmentId).hasReview).toBe(true);
  });

  it('isolates owner replies by business: another owner gets 404', async () => {
    const foreign = await call('PATCH', `/business/reviews/${reviewId}/reply`, { token: otherOwner.token, body: { reply: 'Not my review' } });
    expect(foreign.status).toBe(404);

    const mine = await call('PATCH', `/business/reviews/${reviewId}/reply`, { token: owner.token, body: { reply: 'Thanks for visiting!' } });
    expect(mine.status).toBe(200);
    expect(mine.body.review.ownerReply).toBe('Thanks for visiting!');
    expect(mine.body.review.ownerRepliedAt).toBeTruthy();

    expect((await call('PATCH', `/business/reviews/${reviewId}/reply`, { token: owner.token, body: { reply: '  ' } })).status).toBe(400);
  });

  it('lists reviews publicly with summary, distribution and the owner reply', async () => {
    const res = await call('GET', `/public/${SLUG}/reviews`);
    expect(res.status).toBe(200);
    expect(res.body.reviewCount).toBeGreaterThanOrEqual(5);
    expect(Object.keys(res.body.distribution).sort()).toEqual(['1', '2', '3', '4', '5']);
    const mine = res.body.reviews.find((r) => r.id === reviewId);
    expect(mine).toMatchObject({ customerName: 'E2E B.', ownerReply: 'Thanks for visiting!', verified: true });
    expect((await call('GET', '/public/no-such-business/reviews')).status).toBe(404);
  });

  it('shows the owner their own reviews with an unanswered counter', async () => {
    const res = await call('GET', '/business/reviews', { token: owner.token });
    expect(res.status).toBe(200);
    expect(res.body.reviews.map((r) => r.id)).toContain(reviewId);
    expect(res.body.summary).toHaveProperty('unansweredCount');
    const foreign = await call('GET', '/business/reviews', { token: otherOwner.token });
    expect(foreign.body.reviews.map((r) => r.id)).not.toContain(reviewId);
  });
});

describe('favorites', () => {
  let businessId;

  beforeAll(async () => {
    businessId = owner.business.id;
  });

  it('adds, lists and removes a favourite business', async () => {
    expect((await call('GET', '/customer/favorites', { token: customerA.token })).body.favorites).toEqual([]);

    const added = await call('POST', `/customer/favorites/${businessId}`, { token: customerA.token });
    expect(added.status).toBe(201);
    // Adding twice is idempotent.
    expect((await call('POST', `/customer/favorites/${businessId}`, { token: customerA.token })).status).toBe(201);

    const list = await call('GET', '/customer/favorites', { token: customerA.token });
    expect(list.body.favorites).toHaveLength(1);
    expect(list.body.favorites[0]).toMatchObject({ id: businessId, slug: SLUG });

    // Favourites are private per customer.
    expect((await call('GET', '/customer/favorites', { token: customerB.token })).body.favorites).toEqual([]);

    const removed = await call('DELETE', `/customer/favorites/${businessId}`, { token: customerA.token });
    expect(removed.status).toBe(200);
    expect((await call('GET', '/customer/favorites', { token: customerA.token })).body.favorites).toEqual([]);
  });

  it('returns 404 for an unknown business', async () => {
    expect((await call('POST', '/customer/favorites/999999', { token: customerA.token })).status).toBe(404);
  });
});
