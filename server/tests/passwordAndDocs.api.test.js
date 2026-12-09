// End-to-end API tests for Cila Turu B (password change / reset and the OpenAPI docs).
// Run `npm run db:reset` first; users created here are removed again in afterAll (tokens cascade).
const http = require('http');
const crypto = require('crypto');
const app = require('../src/app');
const { pool } = require('../src/config/db');

const RUN = Date.now();
const OLD = 'Test1234!';
const NEW = 'Brand-New-99!';

let server;
let base;
const emails = [];

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && method !== 'GET' ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed = null;
  try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
  return { status: res.status, body: parsed };
}

const api = (method, path, opts) => call(method, `/api${path}`, opts);
const login = (email, password) => api('POST', '/auth/login', { body: { email, password } });

async function registerCustomer(label) {
  const email = `pw-${RUN}-${label}@test.local`;
  emails.push(email);
  const { status, body } = await api('POST', '/auth/customer/register', { body: { name: `PW ${label}`, email, password: OLD } });
  expect(status).toBe(201);
  return { email, token: body.token };
}

beforeAll(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await pool.query('DELETE FROM users WHERE email = ANY($1)', [emails]);
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

describe('POST /auth/change-password', () => {
  let user;
  beforeAll(async () => { user = await registerCustomer('change'); });

  test('requires authentication', async () => {
    expect((await api('POST', '/auth/change-password', { body: { currentPassword: OLD, newPassword: NEW } })).status).toBe(401);
  });

  test('wrong current password is rejected with INVALID_CURRENT_PASSWORD', async () => {
    const res = await api('POST', '/auth/change-password', { token: user.token, body: { currentPassword: 'nope-nope', newPassword: NEW } });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_CURRENT_PASSWORD');
  });

  test('a too-short new password is a validation error', async () => {
    const res = await api('POST', '/auth/change-password', { token: user.token, body: { currentPassword: OLD, newPassword: 'short' } });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('correct current password changes it: new works, old is rejected', async () => {
    const res = await api('POST', '/auth/change-password', { token: user.token, body: { currentPassword: OLD, newPassword: NEW } });
    expect(res.status).toBe(200);
    expect((await login(user.email, NEW)).status).toBe(200);
    expect((await login(user.email, OLD)).status).toBe(401);
  });

  test('an account without a local password (Google) can set one without the current password', async () => {
    const g = await registerCustomer('google');
    await pool.query('UPDATE users SET password_hash = NULL, google_id = $2 WHERE email = $1', [g.email, `g-${RUN}`]);
    const res = await api('POST', '/auth/change-password', { token: g.token, body: { newPassword: NEW } });
    expect(res.status).toBe(200);
    expect((await login(g.email, NEW)).status).toBe(200);
  });
});

describe('forgot-password and reset-password', () => {
  let user;
  let token;
  beforeAll(async () => { user = await registerCustomer('reset'); });

  test('unknown email gets the same 200 message and no demo link', async () => {
    const known = await api('POST', '/auth/forgot-password', { body: { email: user.email } });
    const unknown = await api('POST', '/auth/forgot-password', { body: { email: `nobody-${RUN}@test.local` } });
    expect(unknown.status).toBe(200);
    expect(unknown.body.message).toBe(known.body.message);
    expect(unknown.body.demoResetUrl).toBeUndefined();
  });

  test('known email gets a demo reset url and only the SHA-256 hash is stored', async () => {
    const res = await api('POST', '/auth/forgot-password', { body: { email: user.email } });
    expect(res.status).toBe(200);
    expect(res.body.demoResetUrl).toMatch(/^\/reset-password\?token=[0-9a-f]{64}$/);
    token = res.body.demoResetUrl.split('token=')[1];
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const { rows } = await pool.query('SELECT token_hash, expires_at FROM password_reset_tokens WHERE token_hash = $1', [hash]);
    expect(rows).toHaveLength(1);
    const raw = await pool.query('SELECT 1 FROM password_reset_tokens WHERE token_hash = $1', [token]);
    expect(raw.rowCount).toBe(0);
    const minutes = (new Date(rows[0].expires_at) - Date.now()) / 60000;
    expect(minutes).toBeGreaterThan(13);
    expect(minutes).toBeLessThanOrEqual(15);
  });

  test('a garbage token and a short password are rejected', async () => {
    const bad = await api('POST', '/auth/reset-password', { body: { token: 'f'.repeat(64), newPassword: NEW } });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_OR_EXPIRED_RESET_TOKEN');
    expect((await api('POST', '/auth/reset-password', { body: { token, newPassword: 'short' } })).status).toBe(400);
  });

  test('valid token resets the password, then cannot be reused', async () => {
    const res = await api('POST', '/auth/reset-password', { body: { token, newPassword: NEW } });
    expect(res.status).toBe(200);
    expect((await login(user.email, NEW)).status).toBe(200);
    expect((await login(user.email, OLD)).status).toBe(401);

    const again = await api('POST', '/auth/reset-password', { body: { token, newPassword: 'Another-Pass-1' } });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('INVALID_OR_EXPIRED_RESET_TOKEN');
    expect((await login(user.email, NEW)).status).toBe(200);
  });

  test('an expired token is rejected', async () => {
    const res = await api('POST', '/auth/forgot-password', { body: { email: user.email } });
    const t = res.body.demoResetUrl.split('token=')[1];
    await pool.query("UPDATE password_reset_tokens SET expires_at = NOW() - INTERVAL '1 minute' WHERE token_hash = $1", [crypto.createHash('sha256').update(t).digest('hex')]);
    const out = await api('POST', '/auth/reset-password', { body: { token: t, newPassword: 'Another-Pass-1' } });
    expect(out.status).toBe(400);
    expect(out.body.error.code).toBe('INVALID_OR_EXPIRED_RESET_TOKEN');
  });

  test('requesting a new link voids the previous one', async () => {
    const first = (await api('POST', '/auth/forgot-password', { body: { email: user.email } })).body.demoResetUrl.split('token=')[1];
    await api('POST', '/auth/forgot-password', { body: { email: user.email } });
    expect((await api('POST', '/auth/reset-password', { body: { token: first, newPassword: 'Another-Pass-1' } })).status).toBe(400);
  });
});

describe('OpenAPI docs', () => {
  test('/api/docs.json is a valid OpenAPI 3.0.3 document with bearer auth and all groups', async () => {
    const res = await call('GET', '/api/docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(res.body.components.securitySchemes.bearerAuth).toMatchObject({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' });
    for (const p of ['/auth/change-password', '/auth/forgot-password', '/auth/reset-password', '/public/{slug}/slots', '/customer/appointments/{id}/reschedule', '/notifications/read-all', '/business/analytics', '/business/cover', '/super-admin/overview']) {
      expect(res.body.paths[p]).toBeDefined();
    }
    expect(res.body.tags.map((t) => t.name)).toEqual(expect.arrayContaining(['Auth', 'Public & Explore', 'Customer Portal', 'Notifications', 'Business Owner', 'Super Admin']));
  });

  test('/api/docs serves the Swagger UI page', async () => {
    const res = await fetch(`${base}/api/docs/`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('swagger-ui');
  });
});
