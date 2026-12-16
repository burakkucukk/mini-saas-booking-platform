// OpenAPI 3.0.3 description of the Mini-SaaS REST API, served at /api/docs (Swagger UI) and /api/docs.json.

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const jsonBody = (schema, required = true) => ({ required, content: { 'application/json': { schema } } });
const obj = (properties = {}, required = []) => ({ type: 'object', properties, ...(required.length ? { required } : {}) });
const str = (extra = {}) => ({ type: 'string', ...extra });
const int = (extra = {}) => ({ type: 'integer', ...extra });
const num = (extra = {}) => ({ type: 'number', ...extra });
const bool = () => ({ type: 'boolean' });
const arr = (items) => ({ type: 'array', items });

const ERR = {
  400: 'Validation error',
  401: 'Missing or invalid token',
  403: 'Forbidden for this role / suspended business',
  404: 'Not found',
  409: 'Conflict',
  422: 'Unprocessable (business rule)',
  429: 'Rate limited (RATE_LIMITED)',
};

function responses(okCode, okDescription, okSchema, errors = []) {
  const out = {
    [okCode]: {
      description: okDescription,
      ...(okSchema ? { content: { 'application/json': { schema: okSchema } } } : {}),
    },
  };
  for (const code of errors) out[code] = { description: ERR[code], content: { 'application/json': { schema: ref('Error') } } };
  return out;
}

const idParam = (name = 'id') => ({ name, in: 'path', required: true, schema: int() });
const slugParam = { name: 'slug', in: 'path', required: true, schema: str(), example: 'classic-cuts' };
const query = (name, schema = str(), description) => ({ name, in: 'query', required: false, schema, ...(description ? { description } : {}) });
const secured = [{ bearerAuth: [] }];

function op(tag, summary, { security = secured, body, params, ok = [200, 'Success', obj()], errors = [], description } = {}) {
  const errs = [...errors];
  if (security.length && !errs.includes(401)) errs.push(401);
  return {
    tags: [tag],
    summary,
    ...(description ? { description } : {}),
    ...(security.length ? { security } : { security: [] }),
    ...(params ? { parameters: params } : {}),
    ...(body ? { requestBody: body } : {}),
    responses: responses(ok[0], ok[1], ok[2], errs),
  };
}

const publicOp = (tag, summary, opts = {}) => op(tag, summary, { ...opts, security: [] });

const session = ref('Session');
const message = obj({ message: str() });

const paths = {
  // ---------------------------------------------------------------- Auth
  '/auth/register': {
    post: publicOp('Auth', 'Register a business owner (creates user, business, default hours and staff)', {
      body: jsonBody(obj({ name: str(), email: str({ format: 'email' }), password: str({ minLength: 8 }), businessName: str(), slug: str() }, ['name', 'email', 'password', 'businessName'])),
      ok: [201, 'Session', session],
      errors: [400, 409],
    }),
  },
  '/auth/customer/register': {
    post: publicOp('Auth', 'Register a customer account', {
      body: jsonBody(obj({ name: str(), email: str({ format: 'email' }), password: str({ minLength: 8 }), phone: str({ example: '05551234567' }) }, ['name', 'email', 'password'])),
      ok: [201, 'Session', session],
      errors: [400, 409],
    }),
  },
  '/auth/login': {
    post: publicOp('Auth', 'Sign in (owner, customer or super admin)', {
      body: jsonBody(obj({ email: str({ format: 'email' }), password: str() }, ['email', 'password'])),
      ok: [200, 'Session with JWT', session],
      errors: [400, 401],
    }),
  },
  '/auth/google': {
    post: publicOp('Auth', 'Sign in a customer with a Google ID token', {
      body: jsonBody(obj({ credential: str() }, ['credential'])),
      ok: [200, 'Session', session],
      errors: [400, 401, 403],
    }),
  },
  '/auth/me': { get: op('Auth', 'Current user (and business for owners)', { ok: [200, 'Session user', obj({ user: ref('User'), business: ref('BusinessRef') })] }) },
  '/auth/change-password': {
    post: op('Auth', 'Change the signed-in user\'s password', {
      description: 'Accounts created through Google (no local password) may set one without `currentPassword`.',
      body: jsonBody(obj({ currentPassword: str(), newPassword: str({ minLength: 8 }) }, ['newPassword'])),
      ok: [200, 'Password updated', message],
      errors: [400],
    }),
  },
  '/auth/forgot-password': {
    post: publicOp('Auth', 'Request a password reset link', {
      description: 'Always returns 200. Outside production the response also carries `demoResetUrl` when the email is registered (no SMTP in this project).',
      body: jsonBody(obj({ email: str({ format: 'email' }) }, ['email'])),
      ok: [200, 'Generic confirmation', obj({ message: str(), demoResetUrl: str({ example: '/reset-password?token=...' }) })],
      errors: [400],
    }),
  },
  '/auth/reset-password': {
    post: publicOp('Auth', 'Set a new password with a reset token (single use, 15 min)', {
      body: jsonBody(obj({ token: str(), newPassword: str({ minLength: 8 }) }, ['token', 'newPassword'])),
      ok: [200, 'Password reset', message],
      errors: [400],
    }),
  },

  // ---------------------------------------------------------------- Public
  '/public/businesses': {
    get: publicOp('Public & Explore', 'Explore businesses', {
      params: [query('search'), query('category', str({ enum: ['barber', 'clinic', 'dietitian', 'tailor', 'beauty', 'other'] })), query('lat', num()), query('lng', num()), query('sort', str({ enum: ['nearest', 'rating', 'name'] }))],
      ok: [200, 'Businesses', obj({ businesses: arr(obj()) })],
    }),
  },
  '/public/{slug}': {
    get: publicOp('Public & Explore', 'Business profile, services and active staff', { params: [slugParam], ok: [200, 'Profile', obj({ business: obj(), services: arr(ref('Service')), staff: arr(obj()) })], errors: [403, 404] }),
  },
  '/public/{slug}/slots': {
    get: publicOp('Public & Explore', 'Available 30-minute slots', {
      params: [slugParam, { ...query('date', str({ format: 'date' })), required: true }, { ...query('serviceId', int()), required: true }, query('staffId', str(), 'Staff id or `any`')],
      ok: [200, 'Slots', obj({ date: str(), timeZone: str(), service: obj(), staffId: int({ nullable: true }), slots: arr(str({ example: '09:30' })) })],
      errors: [400, 403, 404],
    }),
  },
  '/public/{slug}/appointments': {
    post: op('Public & Explore', 'Book an appointment (atomic, 409 on conflict)', {
      security: [{}, { bearerAuth: [] }],
      description: 'Optional JWT: a signed-in customer\'s booking is linked to their account.',
      params: [slugParam],
      body: jsonBody(obj({ serviceId: int(), staffId: str({ description: 'id or omit for any' }), date: str({ format: 'date' }), time: str({ example: '10:00' }), clientName: str(), clientPhone: str({ example: '05551234567' }), notes: str() }, ['serviceId', 'date', 'time', 'clientName', 'clientPhone'])),
      ok: [201, 'Appointment', obj({ appointment: ref('Appointment') })],
      errors: [400, 403, 404, 409, 422],
    }),
  },
  '/public/{slug}/reviews': {
    get: publicOp('Public & Explore', 'Verified reviews with rating distribution', { params: [slugParam], ok: [200, 'Reviews', obj({ avgRating: num(), reviewCount: int(), distribution: obj(), reviews: arr(obj()) })], errors: [403, 404] }),
  },

  // ---------------------------------------------------------------- Customer
  '/customer/appointments': { get: op('Customer Portal', 'My appointments', { ok: [200, 'Appointments', obj({ appointments: arr(ref('Appointment')) })], errors: [403] }) },
  '/customer/appointments/{id}/cancel': { patch: op('Customer Portal', 'Cancel (at least 2 hours before start)', { params: [idParam()], ok: [200, 'Cancelled', obj()], errors: [403, 404, 409, 422] }) },
  '/customer/appointments/{id}/reschedule': {
    patch: op('Customer Portal', 'Reschedule atomically (at least 2 hours before start)', {
      params: [idParam()],
      body: jsonBody(obj({ date: str({ format: 'date' }), time: str(), staffId: str() }, ['date', 'time'])),
      ok: [200, 'Rescheduled', obj()],
      errors: [400, 403, 404, 409, 422],
    }),
  },
  '/customer/favorites': { get: op('Customer Portal', 'List favorites', { ok: [200, 'Favorites', obj({ favorites: arr(obj()) })], errors: [403] }) },
  '/customer/favorites/{businessId}': {
    post: op('Customer Portal', 'Add favorite (idempotent)', { params: [idParam('businessId')], ok: [201, 'Added', obj()], errors: [403, 404] }),
    delete: op('Customer Portal', 'Remove favorite', { params: [idParam('businessId')], ok: [200, 'Removed', obj()], errors: [403] }),
  },
  '/customer/waitlist': {
    get: op('Customer Portal', 'My waitlist entries (active + recently notified)', { ok: [200, 'Entries', obj({ entries: arr(obj()) })], errors: [403] }),
    post: op('Customer Portal', 'Notify me if a slot opens on a fully booked day', {
      body: jsonBody(obj({ businessId: int(), slug: str(), serviceId: int(), staffId: str({ description: 'Staff id, or omit / "any" for Any Available' }), date: str({ format: 'date' }) }, ['serviceId', 'date'])),
      ok: [201, 'Joined', obj({ entry: obj() })],
      errors: [400, 403, 404, 409, 422],
    }),
  },
  '/customer/waitlist/{id}': { delete: op('Customer Portal', 'Leave the waitlist (own entries only)', { params: [idParam()], ok: [200, 'Left', obj({ cancelled: { type: 'boolean' } })], errors: [403, 404] }) },
  '/customer/reviews': {
    post: op('Customer Portal', 'Review a completed appointment', {
      body: jsonBody(obj({ appointmentId: int(), rating: int({ minimum: 1, maximum: 5 }), comment: str() }, ['appointmentId', 'rating'])),
      ok: [201, 'Review', obj({ review: obj() })],
      errors: [400, 403, 404, 409],
    }),
  },

  // ---------------------------------------------------------------- Notifications
  '/notifications': {
    get: op('Notifications', 'List notifications', { params: [query('limit', int({ maximum: 50 })), query('unreadOnly', bool())], ok: [200, 'Notifications', obj({ notifications: arr(obj()), unreadCount: int() })] }),
  },
  '/notifications/read-all': { patch: op('Notifications', 'Mark all as read', { ok: [200, 'Updated', obj({ updated: int(), unreadCount: int() })] }) },
  '/notifications/{id}/read': { patch: op('Notifications', 'Mark one as read', { params: [idParam()], ok: [200, 'Updated', obj()], errors: [404] }) },
  '/notifications/{id}': { delete: op('Notifications', 'Delete a notification', { params: [idParam()], ok: [200, 'Deleted', obj()], errors: [404] }) },

  // ---------------------------------------------------------------- Business owner
  '/business/dashboard': { get: op('Business Owner', 'Dashboard KPIs', { ok: [200, 'Dashboard', obj()], errors: [403] }) },
  '/business/waitlist': {
    get: op('Business Owner', 'Active waitlist of the own business (today onwards)', {
      ok: [200, 'Waitlist', obj({ entries: arr(obj({ id: int(), targetDate: str({ format: 'date' }), serviceTitle: str(), staffName: str({ nullable: true }), customerName: str(), createdAt: str({ format: 'date-time' }) })), total: int() })],
      errors: [403],
    }),
  },
  '/business/profile': {
    get: op('Business Owner', 'Business profile', { ok: [200, 'Profile', obj({ business: obj() })], errors: [403] }),
    put: op('Business Owner', 'Update profile / settings', { body: jsonBody(obj({ name: str(), category: str(), address: str(), phone: str(), bio: str(), latitude: num(), longitude: num(), accentColor: str({ example: '#4f46e5' }) })), ok: [200, 'Updated', obj({ business: obj() })], errors: [400, 403] }),
  },
  '/business/cover': {
    post: op('Business Owner', 'Upload cover photo (JPEG/PNG/WebP, max 3 MB)', {
      body: { required: true, content: { 'multipart/form-data': { schema: obj({ cover: str({ format: 'binary' }) }, ['cover']) } } },
      ok: [200, 'Uploaded', obj({ business: obj() })],
      errors: [400, 403],
    }),
    delete: op('Business Owner', 'Remove cover photo', { ok: [200, 'Removed', obj({ business: obj() })], errors: [403] }),
  },
  '/business/photos': {
    post: op('Business Owner', 'Upload gallery photos (1-6 files, JPEG/PNG/WebP, max 3 MB each; 400 GALLERY_LIMIT_REACHED beyond 6 per business)', {
      body: { required: true, content: { 'multipart/form-data': { schema: obj({ photos: arr(str({ format: 'binary' })) }, ['photos']) } } },
      ok: [201, 'Uploaded; returns the business with its ordered photos', obj({ business: obj() })],
      errors: [400, 403],
    }),
  },
  '/business/photos/reorder': {
    patch: op('Business Owner', 'Reorder the gallery: photoIds must list every photo of the business exactly once; index 0 becomes the cover (400 INVALID_PHOTO_ORDER otherwise)', {
      body: jsonBody(obj({ photoIds: arr(int()) }, ['photoIds'])),
      ok: [200, 'Reordered; returns the business with its ordered photos', obj({ business: obj() })],
      errors: [400, 403, 429],
    }),
  },
  '/business/photos/{id}/cover': {
    patch: op('Business Owner', 'Make a photo the cover (sort_order 0, syncs businesses.cover_image_url)', { params: [idParam()], ok: [200, 'Updated', obj({ business: obj() })], errors: [403, 404] }),
  },
  '/business/photos/{id}': {
    delete: op('Business Owner', 'Delete a gallery photo (the next photo becomes the cover)', { params: [idParam()], ok: [200, 'Deleted', obj({ business: obj() })], errors: [403, 404] }),
  },
  '/business/schedule': {
    get: op('Business Owner', 'Working hours', { ok: [200, 'Schedule', obj({ days: arr(obj()) })], errors: [403] }),
    put: op('Business Owner', 'Replace working hours', { body: jsonBody(obj({ days: arr(obj({ dayOfWeek: int({ minimum: 0, maximum: 6 }), isOpen: bool(), startTime: str(), endTime: str(), breakStart: str(), breakEnd: str() })) })), ok: [200, 'Saved', obj({ days: arr(obj()) })], errors: [400, 403] }),
  },
  '/business/services': {
    get: op('Business Owner', 'List services', { ok: [200, 'Services', obj({ services: arr(ref('Service')) })], errors: [403] }),
    post: op('Business Owner', 'Create service (plan limit applies)', { body: jsonBody(obj({ title: str(), durationMin: int(), price: num() }, ['title', 'durationMin', 'price'])), ok: [201, 'Created', obj({ service: ref('Service') })], errors: [400, 403] }),
  },
  '/business/services/{id}': {
    put: op('Business Owner', 'Update service', { params: [idParam()], body: jsonBody(obj({ title: str(), durationMin: int(), price: num() })), ok: [200, 'Updated', obj({ service: ref('Service') })], errors: [400, 403, 404] }),
    delete: op('Business Owner', 'Delete service (409 SERVICE_IN_USE if booked)', { params: [idParam()], ok: [200, 'Deleted', obj()], errors: [403, 404, 409] }),
  },
  '/business/staff': {
    get: op('Business Owner', 'List staff', { ok: [200, 'Staff', obj({ staff: arr(obj()) })], errors: [403] }),
    post: op('Business Owner', 'Create staff member (plan limit applies)', { body: jsonBody(obj({ name: str(), title: str() }, ['name'])), ok: [201, 'Created', obj({ staff: obj() })], errors: [400, 403] }),
  },
  '/business/staff/{id}': {
    put: op('Business Owner', 'Update staff member', { params: [idParam()], body: jsonBody(obj({ name: str(), title: str(), isActive: bool() })), ok: [200, 'Updated', obj({ staff: obj() })], errors: [400, 403, 404, 409] }),
    delete: op('Business Owner', 'Delete or deactivate staff member', { params: [idParam()], ok: [200, 'Deleted / deactivated', obj()], errors: [403, 404, 409] }),
  },
  '/business/blocked-dates': {
    get: op('Business Owner', 'Upcoming blocked dates', { ok: [200, 'Blocked dates', obj({ blockedDates: arr(obj()) })], errors: [403] }),
    post: op('Business Owner', 'Block a date (whole business or one staff member)', { body: jsonBody(obj({ date: str({ format: 'date' }), staffId: int({ nullable: true }), reason: str() }, ['date'])), ok: [201, 'Created', obj()], errors: [400, 403, 409] }),
  },
  '/business/blocked-dates/{id}': { delete: op('Business Owner', 'Remove a blocked date', { params: [idParam()], ok: [200, 'Deleted', obj()], errors: [403, 404] }) },
  '/business/appointments': {
    get: op('Business Owner', 'Calendar appointments (max 93-day range)', { params: [query('start', str({ format: 'date' })), query('end', str({ format: 'date' })), query('staffId', int()), query('status', str({ enum: ['confirmed', 'completed', 'cancelled', 'no_show'] }))], ok: [200, 'Appointments and stats', obj({ range: obj(), appointments: arr(ref('Appointment')), stats: obj() })], errors: [400, 403] }),
    post: op('Business Owner', 'Walk-in appointment (atomic, 409 SLOT_TAKEN on conflict)', { body: jsonBody(obj({ serviceId: int(), staffId: str(), date: str(), time: str(), clientName: str(), clientPhone: str(), notes: str() }, ['serviceId', 'date', 'time', 'clientName', 'clientPhone'])), ok: [201, 'Created', obj({ appointment: ref('Appointment') })], errors: [400, 403, 409] }),
  },
  '/business/appointments/{id}/status': { patch: op('Business Owner', 'Change appointment status', { params: [idParam()], body: jsonBody(obj({ status: str({ enum: ['confirmed', 'completed', 'cancelled', 'no_show'] }) }, ['status'])), ok: [200, 'Updated', obj()], errors: [400, 403, 404, 409] }) },
  '/business/appointments/{id}/notes': { patch: op('Business Owner', 'Update private business notes', { params: [idParam()], body: jsonBody(obj({ businessNotes: str({ maxLength: 1000 }) }, ['businessNotes'])), ok: [200, 'Updated', obj()], errors: [400, 403, 404] }) },
  '/business/customers': { get: op('Business Owner', 'CRM customer list', { params: [query('search')], ok: [200, 'Customers', obj({ customers: arr(obj()) })], errors: [403] }) },
  '/business/customers/{phone}/appointments': { get: op('Business Owner', 'Appointment history of one customer', { params: [{ name: 'phone', in: 'path', required: true, schema: str() }], ok: [200, 'History', obj()], errors: [403, 404] }) },
  '/business/reviews': { get: op('Business Owner', 'Reviews with summary', { ok: [200, 'Reviews', obj({ summary: obj(), reviews: arr(obj()) })], errors: [403] }) },
  '/business/reviews/{id}/reply': { patch: op('Business Owner', 'Reply to a review', { params: [idParam()], body: jsonBody(obj({ reply: str() }, ['reply'])), ok: [200, 'Replied', obj()], errors: [400, 403, 404] }) },
  '/business/analytics': { get: op('Business Owner', 'Analytics', { params: [query('range', str({ enum: ['7d', '30d', '90d', 'all'] }))], ok: [200, 'Analytics', obj()], errors: [400, 403] }) },
  '/business/export/appointments.csv': { get: op('Business Owner', 'Export appointments as CSV', { ok: [200, 'CSV file', { type: 'string' }], errors: [403] }) },
  '/business/export/customers.csv': { get: op('Business Owner', 'Export customers as CSV', { ok: [200, 'CSV file', { type: 'string' }], errors: [403] }) },
  '/business/billing': { get: op('Business Owner', 'Plan, usage and invoices', { ok: [200, 'Billing', obj({ plan: str(), status: str(), plans: arr(obj()), usage: obj(), invoices: arr(obj()) })], errors: [403] }) },
  '/business/billing/plan': {
    post: op('Business Owner', 'Change plan (demo checkout; Pro needs card brand + last 4)', {
      body: jsonBody(obj({ plan: str({ enum: ['free', 'pro'] }), cardBrand: str({ enum: ['Visa', 'Mastercard'] }), cardLast4: str({ example: '4242' }), cardholderName: str() }, ['plan'])),
      ok: [200, 'Plan changed', obj()],
      errors: [400, 403, 409],
    }),
  },

  // ---------------------------------------------------------------- Super admin
  '/super-admin/overview': { get: op('Super Admin', 'Platform overview', { ok: [200, 'Overview', obj()], errors: [403] }) },
  '/super-admin/businesses': { get: op('Super Admin', 'All businesses', { params: [query('search'), query('plan', str({ enum: ['free', 'pro'] })), query('status', str({ enum: ['active', 'suspended'] }))], ok: [200, 'Businesses', obj({ businesses: arr(obj()) })], errors: [403] }) },
  '/super-admin/businesses/{id}/status': { patch: op('Super Admin', 'Suspend / activate a business', { params: [idParam()], body: jsonBody(obj({ status: str({ enum: ['active', 'suspended'] }) }, ['status'])), ok: [200, 'Updated', obj({ business: obj() })], errors: [400, 403, 404] }) },
  '/super-admin/businesses/{id}/plan': { patch: op('Super Admin', 'Change a business plan (no invoice)', { params: [idParam()], body: jsonBody(obj({ plan: str({ enum: ['free', 'pro'] }) }, ['plan'])), ok: [200, 'Updated', obj({ business: obj() })], errors: [400, 403, 404] }) },

  '/health': { get: publicOp('Auth', 'Health check (verifies the database connection)', { ok: [200, 'OK', obj({ status: str(), database: str(), serverTime: str() })] }) },
};

const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'Mini-SaaS API',
    version: '1.0.0',
    description:
      'REST API of the Mini-SaaS appointment & customer management platform.\n\n' +
      'Sign in with `POST /auth/login`, copy the `token` and press **Authorize**. Errors always look like `{ "error": { "code", "message" } }`.\n\n' +
      'Demo accounts (after `npm run db:reset`): `barber@demo.com`, `customer@demo.com`, `admin@demo.com` — password `Demo1234!`.',
  },
  servers: [{ url: '/api', description: 'Current host' }],
  tags: ['Auth', 'Public & Explore', 'Customer Portal', 'Notifications', 'Business Owner', 'Super Admin'].map((name) => ({ name })),
  paths,
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: obj({ error: obj({ code: str({ example: 'VALIDATION_ERROR' }), message: str(), details: obj() }) }),
      User: obj({ id: int(), name: str(), email: str(), role: str({ enum: ['owner', 'customer', 'super_admin'] }), avatarUrl: str({ nullable: true }), phone: str({ nullable: true }) }),
      BusinessRef: { nullable: true, ...obj({ id: int(), name: str(), slug: str(), plan: str({ enum: ['free', 'pro'] }), status: str({ enum: ['active', 'suspended'] }) }) },
      Session: obj({ token: str(), user: ref('User'), business: ref('BusinessRef') }),
      Service: obj({ id: int(), title: str(), durationMin: int(), price: num() }),
      Appointment: obj({ id: int(), status: str({ enum: ['confirmed', 'completed', 'cancelled', 'no_show'] }), date: str(), startTime: str(), endTime: str(), clientName: str(), clientPhone: str(), notes: str({ nullable: true }), priceSnapshot: num(), service: obj(), staff: obj() }),
    },
  },
};

module.exports = openapi;
