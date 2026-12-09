// End-to-end API tests for Phase 9 (plan limits, billing, analytics, CSV export, super admin, suspension).
// They run against the real Express app and the local PostgreSQL database, so run `npm run db:reset` once before
// `npm test` (admin@demo.com and customer@demo.com are used). Every row created here is removed again in afterAll.
const http = require('http');
const app = require('../src/app');
const { pool } = require('../src/config/db');

const RUN = Date.now();
const PASSWORD = 'Test1234!';

let server;
let base;
let admin;
let customer;
let ownerA; // plan limits + suspension
let ownerB; // analytics
const createdUserEmails = [];

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && method !== 'GET' ? JSON.stringify(body) : undefined,
  });
  const raw = Buffer.from(await res.clone().arrayBuffer());
  const text = await res.text();
  return { status: res.status, headers: res.headers, raw, text, body: text && res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null };
}

async function registerOwner(label) {
  const email = `p9-${RUN}-${label}@test.local`;
  createdUserEmails.push(email);
  const { status, body } = await call('POST', '/auth/register', {
    body: { name: `P9 ${label}`, email, password: PASSWORD, businessName: `P9 ${label} ${RUN}` },
  });
  expect(status).toBe(201);
  return { token: body.token, business: body.business, email };
}

const addService = (owner, n) =>
  call('POST', '/business/services', { token: owner.token, body: { title: `Service ${n}`, durationMin: 30, price: 100 } });
const addStaff = (owner, n) => call('POST', '/business/staff', { token: owner.token, body: { name: `Staff ${n}`, title: 'Stylist' } });

async function login(email, password = 'Demo1234!') {
  const { status, body } = await call('POST', '/auth/login', { body: { email, password } });
  expect(status).toBe(200);
  return body;
}

beforeAll(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  admin = await login('admin@demo.com');
  customer = await login('customer@demo.com');
  ownerA = await registerOwner('limits');
  ownerB = await registerOwner('analytics');
});

afterAll(async () => {
  await pool.query(
    `DELETE FROM appointments WHERE business_id IN (SELECT b.id FROM businesses b JOIN users u ON u.id = b.owner_id WHERE u.email = ANY($1))`,
    [createdUserEmails]
  );
  await pool.query('DELETE FROM users WHERE email = ANY($1)', [createdUserEmails]);
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

describe('session payload', () => {
  test('owner session exposes plan and status; super admin has no business', async () => {
    expect(ownerA.business).toMatchObject({ plan: 'free', status: 'active' });
    expect(admin.user.role).toBe('super_admin');
    expect(admin.business).toBeNull();
    const me = await call('GET', '/auth/me', { token: admin.token });
    expect(me.body.user.email).toBe('admin@demo.com');
  });
});

describe('plan limits', () => {
  test('free plan: 3rd active staff member is refused with PLAN_LIMIT_REACHED', async () => {
    expect((await addStaff(ownerA, 2)).status).toBe(201); // owner staff + this one = 2
    const res = await addStaff(ownerA, 3);
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({ code: 'PLAN_LIMIT_REACHED', limit: 2, plan: 'free' });
  });

  test('free plan: 6th service is refused', async () => {
    for (let n = 1; n <= 5; n += 1) expect((await addService(ownerA, n)).status).toBe(201);
    const res = await addService(ownerA, 6);
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({ code: 'PLAN_LIMIT_REACHED', limit: 5, plan: 'free' });
  });

  test('re-activating an inactive staff member also respects the limit', async () => {
    const { body } = await call('GET', '/business/staff', { token: ownerA.token });
    const [first, second] = body.staff;
    // Deactivate one, add a replacement (back at the limit), then try to re-activate the first.
    expect((await call('PUT', `/business/staff/${second.id}`, { token: ownerA.token, body: { name: second.name, title: 'x', isActive: false } })).status).toBe(200);
    expect((await addStaff(ownerA, 'replacement')).status).toBe(201);
    const res = await call('PUT', `/business/staff/${second.id}`, { token: ownerA.token, body: { name: second.name, title: 'x', isActive: true } });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PLAN_LIMIT_REACHED');
    expect(first.id).toBeDefined();
  });

  test('billing shows live usage', async () => {
    const { status, body } = await call('GET', '/business/billing', { token: ownerA.token });
    expect(status).toBe(200);
    expect(body).toMatchObject({ plan: 'free', usage: { staffUsed: 2, staffLimit: 2, servicesUsed: 5, servicesLimit: 5 } });
    expect(body.plans.map((p) => p.id)).toEqual(['free', 'pro']);
  });

  test('upgrading to pro lifts the limits (201)', async () => {
    const up = await call('POST', '/business/billing/plan', { token: ownerA.token, body: { plan: 'pro', cardBrand: 'Visa', cardLast4: '4242', cardholderName: 'Test Owner' } });
    expect(up.status).toBe(200);
    expect(up.body.plan).toBe('pro');
    expect(up.body.usage).toMatchObject({ staffLimit: null, servicesLimit: null });
    expect(up.body.invoices).toHaveLength(1);
    expect((await addStaff(ownerA, 4)).status).toBe(201);
    expect((await addService(ownerA, 6)).status).toBe(201);
  });

  test('downgrading above the free limits is blocked with 409', async () => {
    const res = await call('POST', '/business/billing/plan', { token: ownerA.token, body: { plan: 'free' } });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DOWNGRADE_BLOCKED');
  });

  test('invalid plan is a 400', async () => {
    const res = await call('POST', '/business/billing/plan', { token: ownerA.token, body: { plan: 'gold' } });
    expect(res.status).toBe(400);
  });
});

describe('analytics and CSV export', () => {
  let serviceId;
  let staffId;
  let otherServiceId;
  let otherStaffId;

  let phoneCounter = 0;
  async function insertAppointment(businessId, svc, stf, daysAgo, status, price, name) {
    // Alice books twice and shares a phone; every other client gets a unique one (customers are grouped by phone).
    const phone = name === 'Analytics Alice' ? '+905550009999' : `+90555000${String((phoneCounter += 1)).padStart(4, '0')}`;
    await pool.query(
      `INSERT INTO appointments (business_id, service_id, staff_id, client_name, client_phone, start_at, end_at, status, price_snapshot)
       VALUES ($1, $2, $3, $4, $8, NOW() - ($5::int * INTERVAL '1 day'), NOW() - ($5::int * INTERVAL '1 day') + INTERVAL '30 minutes', $6, $7)`,
      [businessId, svc, stf, name, daysAgo, status, price, phone]
    );
  }

  beforeAll(async () => {
    serviceId = (await call('POST', '/business/services', { token: ownerB.token, body: { title: 'Cut', durationMin: 30, price: 200 } })).body.service.id;
    staffId = (await call('GET', '/business/staff', { token: ownerB.token })).body.staff[0].id;
    otherServiceId = (await call('GET', '/business/services', { token: ownerA.token })).body.services[0].id;
    otherStaffId = (await call('GET', '/business/staff', { token: ownerA.token })).body.staff[0].id;

    const b = ownerB.business.id;
    await insertAppointment(b, serviceId, staffId, 2, 'completed', 200, 'Analytics Alice');
    await insertAppointment(b, serviceId, staffId, 3, 'completed', 200, 'Analytics Alice');
    await insertAppointment(b, serviceId, staffId, 4, 'completed', 300, 'Analytics Bob, Jr.');
    await insertAppointment(b, serviceId, staffId, 5, 'cancelled', 200, 'Analytics Carol');
    await insertAppointment(b, serviceId, staffId, 6, 'no_show', 200, '=EVIL()');
    await insertAppointment(b, serviceId, staffId, -2, 'confirmed', 250, 'Analytics Dan'); // upcoming
    // Another tenant's data must never leak into ownerB's numbers or exports.
    await insertAppointment(ownerA.business.id, otherServiceId, otherStaffId, 2, 'completed', 9999, 'Other Tenant Client');
  });

  test('KPIs and staff performance come from price_snapshot', async () => {
    const { status, body } = await call('GET', '/business/analytics?range=30d', { token: ownerB.token });
    expect(status).toBe(200);
    expect(body.summary).toMatchObject({
      totalRevenue: 700,
      expectedRevenue: 250,
      totalBookings: 6,
      completionRate: 50,
      cancellationRate: 16.7,
      noShowRate: 16.7,
      averageTicket: 233.33,
    });
    expect(body.staffPerformance).toHaveLength(1);
    expect(body.staffPerformance[0]).toMatchObject({ staffId, totalAppointments: 5, completedAppointments: 3, revenue: 700 });
    expect(body.topServices[0]).toMatchObject({ serviceId, bookings: 5, revenue: 700 });
    expect(body.trend.reduce((sum, p) => sum + p.revenue, 0)).toBe(700);
    expect(body.peakHours.reduce((sum, h) => sum + h.bookings, 0)).toBe(5);
  });

  test('narrow range excludes older appointments; bad range is 400', async () => {
    const narrow = await call('GET', '/business/analytics?range=7d', { token: ownerB.token });
    expect(narrow.body.summary.totalRevenue).toBe(700); // all within 7 days
    const none = await call('GET', '/business/analytics?range=7d', { token: ownerA.token });
    expect(none.body.summary.totalRevenue).toBe(9999);
    expect((await call('GET', '/business/analytics?range=5y', { token: ownerB.token })).status).toBe(400);
  });

  test('appointments.csv is a real attachment with only this business data', async () => {
    const res = await call('GET', '/business/export/appointments.csv', { token: ownerB.token });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    expect(res.headers.get('content-disposition')).toContain('attachment');
    expect([...res.raw.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // UTF-8 BOM (fetch strips it from .text())
    expect(res.text).toContain('Analytics Alice');
    expect(res.text).toContain('"Analytics Bob, Jr."'); // comma is quoted
    expect(res.text).toContain("'=EVIL()"); // formula neutralised
    expect(res.text).not.toContain('Other Tenant Client');
    expect(res.text.trim().split('\r\n')).toHaveLength(1 + 6);
  });

  test('customers.csv is scoped to the business too', async () => {
    const mine = await call('GET', '/business/export/customers.csv', { token: ownerB.token });
    expect(mine.status).toBe(200);
    expect(mine.text).toContain('Analytics Alice');
    expect(mine.text).not.toContain('Other Tenant Client');
    const theirs = await call('GET', '/business/export/customers.csv', { token: ownerA.token });
    expect(theirs.text).toContain('Other Tenant Client');
    expect(theirs.text).not.toContain('Analytics Alice');
  });

  test('analytics and exports require an owner token', async () => {
    expect((await call('GET', '/business/analytics')).status).toBe(401);
    expect((await call('GET', '/business/analytics', { token: customer.token })).status).toBe(403);
    expect((await call('GET', '/business/export/appointments.csv', { token: customer.token })).status).toBe(403);
  });
});

describe('super admin RBAC', () => {
  test.each([
    ['GET', '/super-admin/overview'],
    ['GET', '/super-admin/businesses'],
    ['PATCH', '/super-admin/businesses/1/status'],
    ['PATCH', '/super-admin/businesses/1/plan'],
  ])('%s %s: owner and customer get 403, guests 401', async (method, path) => {
    const body = { status: 'active', plan: 'free' };
    expect((await call(method, path, { token: ownerA.token, body })).status).toBe(403);
    expect((await call(method, path, { token: customer.token, body })).status).toBe(403);
    expect((await call(method, path, { body })).status).toBe(401);
  });

  test('overview reports platform totals and MRR from active pro businesses', async () => {
    const { status, body } = await call('GET', '/super-admin/overview', { token: admin.token });
    expect(status).toBe(200);
    expect(body.totalBusinesses).toBeGreaterThanOrEqual(7);
    expect(body.estimatedMRR).toBe(body.activeProBusinesses * 990);
    expect(body.planDistribution.map((p) => p.plan)).toEqual(['free', 'pro']);
    expect(body.bookingVolume).toHaveLength(30);
  });

  test('business list filters by search, plan and status', async () => {
    const all = await call('GET', '/super-admin/businesses', { token: admin.token });
    const seeded = all.body.businesses.find((b) => b.slug === 'classic-cuts');
    expect(seeded).toMatchObject({ plan: 'pro', status: 'active', ownerEmail: 'barber@demo.com' });
    expect(seeded.appointmentCount).toBeGreaterThan(0);

    const pro = await call('GET', '/super-admin/businesses?plan=pro', { token: admin.token });
    expect(pro.body.businesses.every((b) => b.plan === 'pro')).toBe(true);
    const found = await call('GET', '/super-admin/businesses?search=luna', { token: admin.token });
    expect(found.body.businesses.map((b) => b.slug)).toContain('luna-beauty');
    expect((await call('GET', '/super-admin/businesses?plan=gold', { token: admin.token })).status).toBe(400);
  });

  test('admin can switch a plan', async () => {
    const res = await call('PATCH', `/super-admin/businesses/${ownerB.business.id}/plan`, { token: admin.token, body: { plan: 'pro' } });
    expect(res.status).toBe(200);
    expect(res.body.business.plan).toBe('pro');
    expect((await call('PATCH', '/super-admin/businesses/999999/plan', { token: admin.token, body: { plan: 'pro' } })).status).toBe(404);
    expect((await call('PATCH', `/super-admin/businesses/${ownerB.business.id}/plan`, { token: admin.token, body: { plan: 'x' } })).status).toBe(400);
  });
});

describe('suspension', () => {
  const slug = () => ownerA.business.slug;

  test('suspended business disappears from explore and is closed publicly', async () => {
    expect((await call('GET', '/public/businesses')).body.businesses.map((b) => b.slug)).toContain(slug());

    const suspended = await call('PATCH', `/super-admin/businesses/${ownerA.business.id}/status`, { token: admin.token, body: { status: 'suspended' } });
    expect(suspended.status).toBe(200);
    expect(suspended.body.business.status).toBe('suspended');

    expect((await call('GET', '/public/businesses')).body.businesses.map((b) => b.slug)).not.toContain(slug());
    const profile = await call('GET', `/public/${slug()}`);
    expect(profile.status).toBe(403);
    expect(profile.body.error.code).toBe('BUSINESS_SUSPENDED');
    const booking = await call('POST', `/public/${slug()}/appointments`, { body: {} });
    expect(booking.status).toBe(403);
    expect(booking.body.error.code).toBe('BUSINESS_SUSPENDED');
  });

  test('suspended owner can read but not write', async () => {
    expect((await call('GET', '/business/services', { token: ownerA.token })).status).toBe(200);
    const write = await addService(ownerA, 'blocked');
    expect(write.status).toBe(403);
    expect(write.body.error.code).toBe('BUSINESS_SUSPENDED');
    const me = await call('GET', '/auth/me', { token: ownerA.token });
    expect(me.body.business.status).toBe('suspended');
  });

  test('reactivating reopens the business', async () => {
    const res = await call('PATCH', `/super-admin/businesses/${ownerA.business.id}/status`, { token: admin.token, body: { status: 'active' } });
    expect(res.body.business.status).toBe('active');
    expect((await call('GET', `/public/${slug()}`)).status).toBe(200);
    expect((await call('GET', '/public/businesses')).body.businesses.map((b) => b.slug)).toContain(slug());
    expect((await addService(ownerA, 'again')).status).toBe(201);
  });
});
