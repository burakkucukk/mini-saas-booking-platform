// Waitlist API tests (run `npm run db:reset` first; demo business classic-cuts is used). All rows are removed in afterAll.
const http = require('http');
const app = require('../src/app');
const { pool } = require('../src/config/db');

const RUN = Date.now();
const PASSWORD = 'Test1234!';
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

const dateStr = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' });
const register = (n) => call('POST', '/auth/customer/register', { body: { name: `WL Customer ${n}`, email: `wl-${RUN}-${n}@test.local`, password: PASSWORD } });

let owner, a, b, c, service, staff, days;

async function findFreeDays(count) {
  const found = [];
  for (let o = 150; o < 260 && found.length < count; o += 1) {
    const date = dateStr(o);
    const { body } = await call('GET', `/public/${SLUG}/slots?date=${date}&serviceId=${service.id}&staffId=${staff[0].id}`);
    if (body.slots.length >= 3) found.push({ date, slots: body.slots });
  }
  return found;
}

const book = (token, date, time, staffId) =>
  call('POST', `/public/${SLUG}/appointments`, {
    token,
    body: { serviceId: service.id, staffId, date, time, clientName: 'WL Guest', clientPhone: '+905559990002' },
  });
const join = (token, date, staffId) => call('POST', '/customer/waitlist', { token, body: { slug: SLUG, serviceId: service.id, staffId, date } });
const wlStatus = async (id) => (await pool.query('SELECT status FROM waitlist_entries WHERE id = $1', [id])).rows[0].status;
const notifCount = async (token) =>
  (await call('GET', '/notifications', { token })).body.notifications.filter((n) => n.type === 'waitlist_slot_opened').length;

beforeAll(async () => {
  server = http.createServer(app);
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
  owner = (await call('POST', '/auth/login', { body: { email: 'barber@demo.com', password: 'Demo1234!' } })).body;
  [a, b, c] = [(await register('a')).body, (await register('b')).body, (await register('c')).body];
  const profile = (await call('GET', `/public/${SLUG}`)).body;
  service = profile.services.find((s) => s.durationMin === 30);
  staff = profile.staff;
  days = await findFreeDays(7);
});

afterAll(async () => {
  await pool.query("DELETE FROM notifications WHERE user_id IN (SELECT id FROM users WHERE email LIKE 'wl-%@test.local') OR message LIKE '%WL %'");
  await pool.query("DELETE FROM appointments WHERE client_name = 'WL Guest' OR customer_id IN (SELECT id FROM users WHERE email LIKE 'wl-%@test.local')");
  await pool.query("DELETE FROM users WHERE email LIKE 'wl-%@test.local'");
  await new Promise((r) => server.close(r));
  await pool.end();
});

describe('joining', () => {
  it('adds an entry and blocks a second active one (409 ALREADY_ON_WAITLIST)', async () => {
    const res = await join(a.token, days[0].date, null);
    expect(res.status).toBe(201);
    expect(res.body.entry).toMatchObject({ status: 'active', targetDate: days[0].date, staff: null });
    const dup = await join(a.token, days[0].date, null);
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('ALREADY_ON_WAITLIST');
    await call('DELETE', `/customer/waitlist/${res.body.entry.id}`, { token: a.token });
  });

  it('rejects past dates, unknown services and suspended businesses', async () => {
    expect((await join(a.token, dateStr(-1), null)).status).toBe(422);
    const bad = await call('POST', '/customer/waitlist', { token: a.token, body: { slug: SLUG, serviceId: 99999, date: days[0].date } });
    expect(bad.status).toBe(404);
    await pool.query("UPDATE businesses SET status = 'suspended' WHERE slug = $1", [SLUG]);
    try {
      expect((await join(a.token, days[0].date, null)).status).toBe(403);
    } finally {
      await pool.query("UPDATE businesses SET status = 'active' WHERE slug = $1", [SLUG]);
    }
  });

  it('enforces roles', async () => {
    expect((await join(owner.token, days[0].date, null)).status).toBe(403);
    expect((await join(undefined, days[0].date, null)).status).toBe(401);
    expect((await call('GET', '/customer/waitlist')).status).toBe(401);
  });
});

describe('listing and leaving', () => {
  it('lists own entries and only lets the owner of an entry delete it', async () => {
    const created = (await join(a.token, days[1].date, null)).body.entry;
    const mine = await call('GET', '/customer/waitlist', { token: a.token });
    expect(mine.body.entries.map((e) => e.id)).toContain(created.id);
    expect(mine.body.entries.find((e) => e.id === created.id)).toMatchObject({ business: { slug: SLUG }, service: { id: service.id } });
    expect((await call('GET', '/customer/waitlist', { token: b.token })).body.entries.map((e) => e.id)).not.toContain(created.id);
    expect((await call('DELETE', `/customer/waitlist/${created.id}`, { token: b.token })).status).toBe(404);
    expect((await call('DELETE', `/customer/waitlist/${created.id}`, { token: a.token })).status).toBe(200);
    expect(await wlStatus(created.id)).toBe('cancelled');
  });
});

describe('booking closes the waitlist', () => {
  it("cancels the booker's active and notified entries for that day only", async () => {
    const { date, slots } = days[5];
    const active = (await join(a.token, date, null)).body.entry;
    const otherDay = (await join(a.token, days[6].date, null)).body.entry;
    const otherCustomer = (await join(b.token, date, null)).body.entry;
    const otherService = (await call('GET', `/public/${SLUG}`)).body.services.find((s) => s.id !== service.id);
    const notified = (await call('POST', '/customer/waitlist', { token: a.token, body: { slug: SLUG, serviceId: otherService.id, date } })).body.entry;
    await pool.query("UPDATE waitlist_entries SET status = 'notified', notified_at = NOW() WHERE id = $1", [notified.id]);

    expect((await book(a.token, date, slots[0], staff[0].id)).status).toBe(201);

    expect(await wlStatus(active.id)).toBe('cancelled');
    expect(await wlStatus(notified.id)).toBe('cancelled');
    expect(await wlStatus(otherDay.id)).toBe('active');
    expect(await wlStatus(otherCustomer.id)).toBe('active');
  });
});

describe('owner waitlist view', () => {
  it('shows only the own business, only active upcoming entries, and rejects non-owners', async () => {
    const mine = (await join(c.token, days[6].date, staff[0].id)).body.entry;
    const gone = (await join(b.token, days[6].date, null)).body.entry;
    await call('DELETE', `/customer/waitlist/${gone.id}`, { token: b.token });

    const res = await call('GET', '/business/waitlist', { token: owner.token });
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(res.body.entries.length);
    expect(res.body.entries.find((e) => e.id === mine.id)).toMatchObject({
      targetDate: days[6].date,
      serviceTitle: service.title,
      staffName: staff[0].name,
      customerName: 'WL Customer c',
    });
    expect(res.body.entries.map((e) => e.id)).not.toContain(gone.id);

    // Another owner sees none of it, even when trying to name the business.
    const other = (await call('POST', '/auth/login', { body: { email: 'dietitian@demo.com', password: 'Demo1234!' } })).body;
    const { rows } = await pool.query('SELECT id FROM businesses WHERE slug = $1', [SLUG]);
    const foreign = await call('GET', `/business/waitlist?businessId=${rows[0].id}`, { token: other.token });
    expect(foreign.status).toBe(200);
    expect(foreign.body.entries.map((e) => e.id)).not.toContain(mine.id);

    expect((await call('GET', '/business/waitlist', { token: c.token })).status).toBe(403);
    expect((await call('GET', '/business/waitlist')).status).toBe(401);
  });
});

describe('notifications when a slot is freed', () => {
  it('customer cancel notifies waiting customers (not the canceller) and marks entries notified', async () => {
    const { date, slots } = days[2];
    const appt = (await book(a.token, date, slots[0], staff[0].id)).body.appointment;
    const eb = (await join(b.token, date, null)).body.entry;
    const ea = (await join(a.token, date, null)).body.entry; // the canceller is also waiting
    expect((await call('PATCH', `/customer/appointments/${appt.id}/cancel`, { token: a.token })).status).toBe(200);
    expect(await wlStatus(eb.id)).toBe('notified');
    expect(await wlStatus(ea.id)).toBe('active');
    expect(await notifCount(b.token)).toBe(1);
    expect(await notifCount(a.token)).toBe(0);
    const n = (await call('GET', '/notifications', { token: b.token })).body.notifications.find((x) => x.type === 'waitlist_slot_opened');
    expect(n.link).toBe(`/book/${SLUG}`);
    await call('DELETE', `/customer/waitlist/${ea.id}`, { token: a.token });
  });

  it('owner cancellation notifies waiting customers', async () => {
    const { date, slots } = days[3];
    const appt = (await book(a.token, date, slots[0], staff[0].id)).body.appointment;
    const ec = (await join(c.token, date, null)).body.entry;
    const res = await call('PATCH', `/business/appointments/${appt.id}/status`, { token: owner.token, body: { status: 'cancelled' } });
    expect(res.status).toBe(200);
    expect(await wlStatus(ec.id)).toBe('notified');
    expect(await notifCount(c.token)).toBe(1);
  });

  it('reschedule notifies for the old day', async () => {
    const from = days[4];
    const to = days[0];
    const appt = (await book(a.token, from.date, from.slots[0], staff[0].id)).body.appointment;
    const eb = (await join(b.token, from.date, null)).body.entry;
    const res = await call('PATCH', `/customer/appointments/${appt.id}/reschedule`, { token: a.token, body: { date: to.date, time: to.slots[0], staffId: staff[0].id } });
    expect(res.status).toBe(200);
    expect(await wlStatus(eb.id)).toBe('notified');
    expect(await notifCount(b.token)).toBe(2);
  });

  it('matches staff-specific entries only for that staff member; "any" matches every one', async () => {
    if (staff.length < 2) return;
    const probe = await Promise.all(days.map(async (d) => ({ d, s: (await call('GET', `/public/${SLUG}/slots?date=${d.date}&serviceId=${service.id}&staffId=${staff[1].id}`)).body.slots })));
    const day = probe.find((p) => p.s.length >= 2);
    if (!day) return;
    const date = day.d.date;
    await pool.query("UPDATE waitlist_entries SET status = 'cancelled' WHERE customer_id IN (SELECT id FROM users WHERE email LIKE 'wl-%@test.local') AND target_date = $1", [date]);
    const appt = (await book(a.token, date, day.s[0], staff[1].id)).body.appointment;
    const other = (await join(b.token, date, staff[0].id)).body.entry; // waits for a different staff member
    const same = (await join(c.token, date, staff[1].id)).body.entry;
    await call('PATCH', `/customer/appointments/${appt.id}/cancel`, { token: a.token });
    expect(await wlStatus(other.id)).toBe('active');
    expect(await wlStatus(same.id)).toBe('notified');
  });
});
