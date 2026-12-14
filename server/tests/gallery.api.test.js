// End-to-end API tests for the multi-photo business gallery.
// Run `npm run db:reset` first; test owners (and their photos, files and rows) are removed again in afterAll.
const http = require('http');
const fs = require('fs');
const path = require('path');
const app = require('../src/app');
const { pool } = require('../src/config/db');
const { UPLOADS_DIR } = require('../src/middleware/upload');

const RUN = Date.now();
const PASSWORD = 'Test1234!';
// Smallest valid-looking 1x1 JPEG; content is irrelevant, only the declared MIME type is checked.
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');

let server;
let base;
const emails = [];
const filesBefore = new Set();

async function call(method, route, { token, body, form } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}/api${route}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  const text = await res.text();
  let parsed = null;
  try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
  return { status: res.status, body: parsed };
}

function photoForm(count, { type = 'image/jpeg', size } = {}) {
  const form = new FormData();
  for (let i = 0; i < count; i++) {
    const data = size ? Buffer.concat([JPEG, Buffer.alloc(size)]) : JPEG;
    form.append('photos', new Blob([data], { type }), `p${i}.jpg`);
  }
  return form;
}

async function registerOwner(label) {
  const email = `gal-${RUN}-${label}@test.local`;
  emails.push(email);
  const { status, body } = await call('POST', '/auth/register', { body: { name: `Gallery ${label}`, email, password: PASSWORD, businessName: `Gallery ${label} ${RUN}` } });
  expect(status).toBe(201);
  return { token: body.token, businessId: body.business.id, slug: body.business.slug };
}

const upload = (owner, count, opts) => call('POST', '/business/photos', { token: owner.token, form: photoForm(count, opts) });
const coverOf = async (businessId) => (await pool.query('SELECT cover_image_url FROM businesses WHERE id = $1', [businessId])).rows[0].cover_image_url;
const fileOf = (url) => path.join(UPLOADS_DIR, path.basename(url));

beforeAll(async () => {
  fs.readdirSync(UPLOADS_DIR).forEach((f) => filesBefore.add(f));
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await pool.query('DELETE FROM users WHERE email = ANY($1)', [emails]); // businesses and photos cascade
  fs.readdirSync(UPLOADS_DIR).filter((f) => !filesBefore.has(f) && f !== '.gitkeep').forEach((f) => fs.unlinkSync(path.join(UPLOADS_DIR, f)));
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

describe('seeded gallery (public)', () => {
  test('GET /public/:slug returns the 3 seed photos in order and the first one is the cover', async () => {
    const { status, body } = await call('GET', '/public/classic-cuts');
    expect(status).toBe(200);
    expect(body.business.photos.map((p) => p.sortOrder)).toEqual([0, 1, 2]);
    expect(body.business.photos.map((p) => p.imageUrl)).toEqual(['/covers/barber-1.jpg', '/covers/barber-2.jpg', '/covers/barber-3.jpg']);
    expect(body.business.coverImageUrl).toBe('/covers/barber-1.jpg');
  });

  test('GET /public/businesses exposes photoCount', async () => {
    const { body } = await call('GET', '/public/businesses');
    expect(body.businesses.length).toBeGreaterThan(0);
    for (const b of body.businesses.filter((x) => x.slug === 'classic-cuts')) expect(b.photoCount).toBe(3);
  });
});

describe('owner gallery management', () => {
  let owner;
  beforeAll(async () => { owner = await registerOwner('a'); });

  test('requires an owner token', async () => {
    expect((await call('POST', '/business/photos', { form: photoForm(1) })).status).toBe(401);
  });

  test('rejects non-image uploads and files over 3 MB', async () => {
    const bad = await upload(owner, 1, { type: 'text/plain' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_FILE_TYPE');
    const big = await upload(owner, 1, { size: 3 * 1024 * 1024 + 10 });
    expect(big.status).toBe(400);
    expect(big.body.error.code).toBe('FILE_TOO_LARGE');
  });

  test('uploading several photos at once stores them in order; the first becomes the cover', async () => {
    const res = await upload(owner, 2);
    expect(res.status).toBe(201);
    const { photos, coverImageUrl } = res.body.business;
    expect(photos.map((p) => p.sortOrder)).toEqual([0, 1]);
    expect(coverImageUrl).toBe(photos[0].imageUrl);
    expect(await coverOf(owner.businessId)).toBe(photos[0].imageUrl);
    expect(fs.existsSync(fileOf(photos[0].imageUrl))).toBe(true);
  });

  test('exceeding 6 photos returns 400 GALLERY_LIMIT_REACHED and deletes the new files', async () => {
    expect((await upload(owner, 4)).status).toBe(201); // 6 / 6
    const before = fs.readdirSync(UPLOADS_DIR).length;
    const over = await upload(owner, 1);
    expect(over.status).toBe(400);
    expect(over.body.error.code).toBe('GALLERY_LIMIT_REACHED');
    expect(fs.readdirSync(UPLOADS_DIR).length).toBe(before);
    const tooMany = await upload(owner, 7);
    expect(tooMany.body.error.code).toBe('GALLERY_LIMIT_REACHED');
    expect(fs.readdirSync(UPLOADS_DIR).length).toBe(before);
  });

  test('PATCH /business/photos/:id/cover moves the photo to the front and syncs cover_image_url', async () => {
    const { body } = await call('GET', '/business/profile', { token: owner.token });
    const target = body.business.photos[3];
    const res = await call('PATCH', `/business/photos/${target.id}/cover`, { token: owner.token });
    expect(res.status).toBe(200);
    const { photos, coverImageUrl } = res.body.business;
    expect(photos[0].id).toBe(target.id);
    expect(photos.map((p) => p.sortOrder)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(coverImageUrl).toBe(target.imageUrl);
    expect(await coverOf(owner.businessId)).toBe(target.imageUrl);
    const pub = await call('GET', `/public/${owner.slug}`);
    expect(pub.body.business.photos[0].id).toBe(target.id);
  });

  test('deleting the cover promotes the next photo and removes the file; deleting all clears the cover', async () => {
    let profile = (await call('GET', '/business/profile', { token: owner.token })).body.business;
    while (profile.photos.length > 0) {
      const [first, second] = profile.photos;
      const res = await call('DELETE', `/business/photos/${first.id}`, { token: owner.token });
      expect(res.status).toBe(200);
      expect(fs.existsSync(fileOf(first.imageUrl))).toBe(false);
      expect(res.body.business.coverImageUrl).toBe(second ? second.imageUrl : null);
      expect(await coverOf(owner.businessId)).toBe(second ? second.imageUrl : null);
      profile = res.body.business;
    }
    expect(profile.photos).toEqual([]);
  });

  test('legacy POST /business/cover stays in sync with the gallery', async () => {
    const form = new FormData();
    form.append('cover', new Blob([JPEG], { type: 'image/jpeg' }), 'c.jpg');
    const res = await call('POST', '/business/cover', { token: owner.token, form });
    expect(res.status).toBe(200);
    expect(res.body.business.photos).toHaveLength(1);
    expect(res.body.business.photos[0].imageUrl).toBe(res.body.business.coverImageUrl);
    const removed = await call('DELETE', '/business/cover', { token: owner.token });
    expect(removed.body.business.coverImageUrl).toBeNull();
    expect(removed.body.business.photos).toEqual([]);
  });
});

describe('PATCH /business/photos/reorder', () => {
  let owner;
  let photos;
  const reorder = (o, photoIds) => call('PATCH', '/business/photos/reorder', { token: o.token, body: { photoIds } });

  beforeAll(async () => {
    owner = await registerOwner('reorder');
    photos = (await upload(owner, 4)).body.business.photos;
  });

  test('requires an owner token', async () => {
    expect((await call('PATCH', '/business/photos/reorder', { body: { photoIds: [] } })).status).toBe(401);
  });

  test('applies the new order, renumbers 0..n-1 and syncs the cover column', async () => {
    const ids = photos.map((p) => p.id);
    const next = [ids[2], ids[0], ids[3], ids[1]];
    const res = await reorder(owner, next);
    expect(res.status).toBe(200);
    const { photos: ordered, coverImageUrl } = res.body.business;
    expect(ordered.map((p) => p.id)).toEqual(next);
    expect(ordered.map((p) => p.sortOrder)).toEqual([0, 1, 2, 3]);
    const first = photos.find((p) => p.id === next[0]);
    expect(coverImageUrl).toBe(first.imageUrl);
    expect(await coverOf(owner.businessId)).toBe(first.imageUrl);
    const pub = await call('GET', `/public/${owner.slug}`);
    expect(pub.body.business.photos.map((p) => p.id)).toEqual(next);
  });

  test('rejects incomplete, duplicated, unknown and malformed id lists without changing anything', async () => {
    const current = (await call('GET', '/business/profile', { token: owner.token })).body.business.photos.map((p) => p.id);
    const attempts = [
      current.slice(1), // missing one
      [...current, current[0]], // duplicate / too many
      [current[0], current[0], current[1], current[2]], // duplicate, right length
      [...current.slice(1), 999999999], // unknown id
      'nope',
      ['1', '2'],
    ];
    for (const photoIds of attempts) {
      const res = await reorder(owner, photoIds);
      expect(res.status).toBe(400);
    }
    const after = (await call('GET', '/business/profile', { token: owner.token })).body.business.photos.map((p) => p.id);
    expect(after).toEqual(current);
  });

  test("a business cannot reorder using another business's photo ids", async () => {
    const other = await registerOwner('reorder-other');
    const otherPhotos = (await upload(other, 2)).body.business.photos;
    const mineBefore = (await call('GET', '/business/profile', { token: owner.token })).body.business.photos.map((p) => p.id);

    const stolen = await reorder(owner, [...mineBefore.slice(0, 3), otherPhotos[0].id]);
    expect([400, 403]).toContain(stolen.status);
    const swapped = await reorder(other, [otherPhotos[1].id, mineBefore[0]]);
    expect([400, 403]).toContain(swapped.status);

    const mineAfter = (await call('GET', '/business/profile', { token: owner.token })).body.business.photos.map((p) => p.id);
    const otherAfter = (await call('GET', '/business/profile', { token: other.token })).body.business.photos.map((p) => p.id);
    expect(mineAfter).toEqual(mineBefore);
    expect(otherAfter).toEqual(otherPhotos.map((p) => p.id));
  });
});

describe('multi-tenant isolation', () => {
  test("business A cannot set the cover of, or delete, business B's photo", async () => {
    const a = await registerOwner('iso-a');
    const b = await registerOwner('iso-b');
    const { body } = await upload(b, 2);
    const [, second] = body.business.photos;

    for (const res of [
      await call('PATCH', `/business/photos/${second.id}/cover`, { token: a.token }),
      await call('DELETE', `/business/photos/${second.id}`, { token: a.token }),
    ]) {
      expect([403, 404]).toContain(res.status);
    }
    const after = (await call('GET', '/business/profile', { token: b.token })).body.business;
    expect(after.photos.map((p) => p.id)).toEqual(body.business.photos.map((p) => p.id));
    expect(fs.existsSync(fileOf(second.imageUrl))).toBe(true);
  });
});
