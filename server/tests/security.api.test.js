// Security hardening: helmet headers and express-rate-limit. Limiting is skipped under NODE_ENV=test
// unless ENABLE_RATE_LIMIT_IN_TEST=true, which this suite sets before the app is loaded.
process.env.ENABLE_RATE_LIMIT_IN_TEST = 'true';

const http = require('http');
const app = require('../src/app');
const { pool } = require('../src/config/db');

let server;
let base;

beforeAll(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

describe('helmet', () => {
  test('API responses carry the standard security headers', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(res.headers.get('strict-transport-security')).toMatch(/max-age=/);
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('x-powered-by')).toBeNull();
  });

  test('cross-origin resource policy allows /uploads images to be embedded by the dev server', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
  });

  test('cross-origin opener policy allows Google Sign-In popups', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.headers.get('cross-origin-opener-policy')).toBe('same-origin-allow-popups');
  });

  test('Swagger UI stays usable: no Content-Security-Policy header', async () => {
    const res = await fetch(`${base}/api/docs/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toBeNull();
  });
});

describe('rate limiting', () => {
  const login = () => fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nobody@rate-limit.test', password: 'wrong-password' }),
  });

  test('auth endpoints allow 20 requests per window, then answer 429 RATE_LIMITED', async () => {
    for (let i = 0; i < 20; i++) {
      const res = await login();
      expect(res.status).not.toBe(429);
    }
    const blocked = await login();
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({ error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.' } });
    expect(blocked.headers.get('ratelimit')).toBeTruthy();
  });

  test('the limit is per endpoint group: other routes keep working', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
  });

  test('public booking creation has its own 30-request limit', async () => {
    const post = () => fetch(`${base}/api/public/classic-cuts/appointments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    for (let i = 0; i < 30; i++) expect((await post()).status).not.toBe(429);
    const blocked = await post();
    expect(blocked.status).toBe(429);
    expect((await blocked.json()).error.code).toBe('RATE_LIMITED');
  });
});