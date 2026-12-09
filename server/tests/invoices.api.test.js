// End-to-end API tests for Phase 10 (simulated Pro checkout and real invoice history).
// Run `npm run db:reset` first; every user created here is removed again in afterAll (invoices cascade).
const http = require('http');
const app = require('../src/app');
const { pool } = require('../src/config/db');

const RUN = Date.now();
const CARD = { cardBrand: 'Visa', cardLast4: '4242', cardholderName: 'Test Owner' };

let server;
let base;
let ownerA;
let ownerB;
const emails = [];

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && method !== 'GET' ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

async function registerOwner(label) {
  const email = `p10-${RUN}-${label}@test.local`;
  emails.push(email);
  const { status, body } = await call('POST', '/auth/register', {
    body: { name: `P10 ${label}`, email, password: 'Test1234!', businessName: `P10 ${label} ${RUN}` },
  });
  expect(status).toBe(201);
  return { token: body.token };
}

const invoicesOf = async (owner) => (await call('GET', '/business/billing', { token: owner.token })).body.invoices;
const upgrade = (owner, body = CARD) => call('POST', '/business/billing/plan', { token: owner.token, body: { plan: 'pro', ...body } });

beforeAll(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  ownerA = await registerOwner('a');
  ownerB = await registerOwner('b');
});

afterAll(async () => {
  await pool.query('DELETE FROM users WHERE email = ANY($1)', [emails]);
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

describe('Pro checkout and invoices', () => {
  test('a new free business starts with zero invoices', async () => {
    expect(await invoicesOf(ownerA)).toEqual([]);
  });

  test('upgrade requires valid card details and creates nothing when they are missing', async () => {
    expect((await upgrade(ownerA, {})).status).toBe(400);
    expect((await upgrade(ownerA, { ...CARD, cardLast4: '42' })).status).toBe(400);
    expect((await upgrade(ownerA, { ...CARD, cardBrand: 'Discover' })).status).toBe(400);
    expect(await invoicesOf(ownerA)).toEqual([]);
    expect((await call('GET', '/business/billing', { token: ownerA.token })).body.plan).toBe('free');
  });

  test('free to pro creates exactly one paid ₺990.00 invoice dated today', async () => {
    const res = await upgrade(ownerA);
    expect(res.status).toBe(200);
    expect(res.body.plan).toBe('pro');
    expect(res.body.invoices).toHaveLength(1);
    expect(res.body.invoices[0]).toMatchObject({
      plan: 'pro',
      amountCents: 99000,
      currency: 'TRY',
      status: 'paid',
      cardBrand: 'Visa',
      cardLast4: '4242',
    });
    expect(res.body.invoices[0].invoiceNumber).toMatch(/^INV-\d{4}-\d{4}$/);
    expect(res.body.invoices[0].paidAt.slice(0, 10)).toBe(new Date().toISOString().slice(0, 10));
  });

  test('upgrading again while already pro does not bill twice', async () => {
    expect((await upgrade(ownerA)).status).toBe(200);
    expect(await invoicesOf(ownerA)).toHaveLength(1);
  });

  test('concurrent upgrades produce a single invoice', async () => {
    await Promise.all([upgrade(ownerB), upgrade(ownerB), upgrade(ownerB)]);
    expect(await invoicesOf(ownerB)).toHaveLength(1);
  });

  test('invoices are tenant-isolated and need an owner token', async () => {
    const a = await invoicesOf(ownerA);
    const b = await invoicesOf(ownerB);
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0].id).not.toBe(b[0].id);
    expect(a[0].invoiceNumber).not.toBe(b[0].invoiceNumber);
    expect((await call('GET', '/business/billing')).status).toBe(401);
  });

  test('the full card number and CVC are never stored', async () => {
    const { rows } = await pool.query('SELECT * FROM invoices LIMIT 1');
    expect(Object.keys(rows[0]).sort()).toEqual(
      ['amount_cents', 'business_id', 'card_brand', 'card_last4', 'currency', 'description', 'id', 'invoice_number', 'paid_at', 'plan', 'status']
    );
  });

  test('downgrade to free keeps history and does not create an invoice', async () => {
    const res = await call('POST', '/business/billing/plan', { token: ownerA.token, body: { plan: 'free' } });
    expect(res.status).toBe(200);
    expect(res.body.plan).toBe('free');
    expect(res.body.invoices).toHaveLength(1);
  });

  test('seeded pro businesses have invoice history, seeded free ones have none', async () => {
    const { rows } = await pool.query(
      `SELECT b.slug, b.plan, COUNT(i.id)::int AS n FROM businesses b LEFT JOIN invoices i ON i.business_id = b.id
       WHERE b.slug IN ('classic-cuts','luna-beauty','balance-nutrition','webb-tailoring','bosphorus-clinic') GROUP BY b.slug, b.plan`
    );
    for (const r of rows) expect(r.n).toBe(r.plan === 'pro' ? 3 : 0);
    expect(rows).toHaveLength(5);
  });
});
