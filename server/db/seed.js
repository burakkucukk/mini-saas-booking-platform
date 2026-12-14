// Demo seed data (English). Re-runnable: wipes existing data first.
const bcrypt = require('bcrypt');
const { pool } = require('../src/config/db');
const env = require('../src/config/env');

const DEMO_PASSWORD = 'Demo1234!';
const TZ_OFFSET = '+03:00'; // Europe/Istanbul (no DST)

const pad = (n) => String(n).padStart(2, '0');
const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};
const ts = (offsetDays, hhmm) => `${dateStr(addDays(offsetDays))}T${hhmm}:00${TZ_OFFSET}`;
const plusMin = (offsetDays, hhmm, mins) => {
  const [h, m] = hhmm.split(':').map(Number);
  const total = h * 60 + m + mins;
  return ts(offsetDays, `${pad(Math.floor(total / 60))}:${pad(total % 60)}`);
};

async function insertBusiness(client, { owner, business, staff, services, hours, plan = 'free' }) {
  const hash = await bcrypt.hash(DEMO_PASSWORD, env.bcryptSaltRounds);
  const u = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'owner') RETURNING id`,
    [owner.name, owner.email, hash]
  );
  const b = await client.query(
    `INSERT INTO businesses (name, slug, owner_id, category, address, phone, bio, latitude, longitude, accent_color, plan, cover_image_url)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
    [business.name, business.slug, u.rows[0].id, business.category, business.address, business.phone, business.bio, business.lat, business.lng, business.accent || '#4f46e5', plan, `/covers/${business.category}-1.jpg`]
  );
  const businessId = b.rows[0].id;

  // Gallery: three local photos per demo business; sort_order 0 is the cover (mirrored in businesses.cover_image_url).
  for (let i = 0; i < 3; i++) {
    await client.query('INSERT INTO business_photos (business_id, image_url, sort_order) VALUES ($1,$2,$3)', [businessId, `/covers/${business.category}-${i + 1}.jpg`, i]);
  }

  const staffIds = [];
  for (const [name, title] of staff) {
    const r = await client.query('INSERT INTO staff (business_id, name, title) VALUES ($1,$2,$3) RETURNING id', [businessId, name, title]);
    staffIds.push(r.rows[0].id);
  }

  const serviceIds = [];
  for (const s of services) {
    const r = await client.query(
      `INSERT INTO services (business_id, title, duration_min, price) VALUES ($1,$2,$3,$4) RETURNING id`,
      [businessId, s.title, s.duration, s.price]
    );
    serviceIds.push(r.rows[0].id);
  }

  for (const h of hours) {
    await client.query(
      `INSERT INTO working_hours (business_id, day_of_week, start_time, end_time, break_start, break_end)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [businessId, h.day, h.start, h.end, h.breakStart || null, h.breakEnd || null]
    );
  }
  return { businessId, serviceIds, staffIds, hours };
}

async function insertAppointments(client, { businessId, staffIds }, durations, prices, rows) {
  for (const [day, time, serviceId, staffIdx, name, phone, status, notes] of rows) {
    await client.query(
      `INSERT INTO appointments (business_id, service_id, staff_id, client_name, client_phone, start_at, end_at, status, notes, price_snapshot)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [businessId, serviceId, staffIds[staffIdx], name, phone, ts(day, time), plusMin(day, time, durations[serviceId]), status, notes || null, prices[serviceId]]
    );
  }
}

/** First day offset >= minOffset that falls on one of the open weekdays (0 = Sunday). */
function nextOpenDay(minOffset, openWeekdays) {
  let offset = minOffset;
  while (!openWeekdays.includes(addDays(offset).getDay())) offset += 1;
  return offset;
}

async function insertCustomer(client, { name, email, phone }) {
  const hash = await bcrypt.hash(DEMO_PASSWORD, env.bcryptSaltRounds);
  const r = await client.query(
    "INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'customer') RETURNING id",
    [name, email, hash]
  );
  return { id: r.rows[0].id, name, phone };
}

/** One appointment linked to a customer account; start is an ISO timestamp, the price is frozen from the service. */
async function insertCustomerAppointment(client, biz, { serviceIdx, staffIdx, customer, startAt, status }) {
  const sv = await client.query('SELECT id, duration_min, price FROM services WHERE id = $1', [biz.serviceIds[serviceIdx]]);
  const { id, duration_min: duration, price } = sv.rows[0];
  const start = new Date(startAt);
  const end = new Date(start.getTime() + duration * 60000);
  const r = await client.query(
    `INSERT INTO appointments (business_id, service_id, staff_id, customer_id, client_name, client_phone, start_at, end_at, status, price_snapshot)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [biz.businessId, id, biz.staffIds[staffIdx], customer.id, customer.name, customer.phone, start, end, status, price]
  );
  return r.rows[0].id;
}

async function insertReview(client, biz, { appointmentId, customer, rating, comment, reply, daysAgo }) {
  const created = new Date(Date.now() - daysAgo * 86400000);
  await client.query(
    `INSERT INTO reviews (business_id, appointment_id, customer_id, rating, comment, owner_reply, owner_replied_at, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [biz.businessId, appointmentId, customer.id, rating, comment, reply || null, reply ? new Date(created.getTime() + 6 * 3600000) : null, created]
  );
}

// Deterministic pseudo-random numbers so every reset produces the same demo data.
function makeRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const HISTORY_CLIENTS = [
  'Emily Carter', 'Noah Fisher', 'Ava Mitchell', 'Lucas Hart', 'Mia Turner', 'Ethan Brooks', 'Chloe Adams',
  'Oliver Price', 'Grace Howard', 'Henry Cole', 'Zoe Bennett', 'Jack Morris',
];

/**
 * Spreads past appointments over the last 30 days (about 70% completed, 15% cancelled, 15% no-show) so the
 * analytics charts, staff performance and CRM look realistic. A staff member never gets two bookings at the same time.
 */
async function insertHistory(client, biz, seedNo) {
  const rand = makeRandom(seedNo);
  const { rows: services } = await client.query('SELECT id, duration_min, price FROM services WHERE business_id = $1 ORDER BY id', [biz.businessId]);
  const hoursByDay = new Map(biz.hours.map((h) => [h.day, h]));
  const busy = new Map(); // "staffId|daysAgo" -> start minutes already booked

  for (let daysAgo = 30; daysAgo >= 1; daysAgo -= 1) {
    const day = hoursByDay.get(addDays(-daysAgo).getDay());
    if (!day) continue;
    const openH = Number(day.start.split(':')[0]);
    const closeH = Number(day.end.split(':')[0]);
    for (const staffId of biz.staffIds) {
      const bookings = Math.floor(rand() * 3) + (rand() < 0.5 ? 1 : 0);
      for (let i = 0; i < bookings; i += 1) {
        const hour = openH + Math.floor(rand() * Math.max(1, closeH - openH - 2));
        const time = `${pad(hour)}:${rand() < 0.5 ? '00' : '30'}`;
        const startMin = hour * 60 + Number(time.slice(3));
        const inBreak = day.breakStart && time >= day.breakStart && time < day.breakEnd;
        const taken = busy.get(`${staffId}|${daysAgo}`) || [];
        // Services last at most 60 minutes, so starts at least 60 minutes apart can never overlap.
        if (inBreak || taken.some((m) => Math.abs(m - startMin) < 60)) continue;
        busy.set(`${staffId}|${daysAgo}`, [...taken, startMin]);
        const service = services[Math.floor(rand() * services.length)];
        const roll = rand();
        const status = roll < 0.7 ? 'completed' : roll < 0.85 ? 'cancelled' : 'no_show';
        const clientIdx = Math.floor(rand() * HISTORY_CLIENTS.length);
        await client.query(
          `INSERT INTO appointments (business_id, service_id, staff_id, client_name, client_phone, start_at, end_at, status, price_snapshot)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [biz.businessId, service.id, staffId, HISTORY_CLIENTS[clientIdx], `+90555400${String(clientIdx).padStart(4, '0')}`,
            ts(-daysAgo, time), plusMin(-daysAgo, time, service.duration_min), status, service.price]
        );
      }
    }
  }
}

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'TRUNCATE invoices, notifications, favorites, reviews, financial_records, appointments, blocked_dates, staff, working_hours, services, businesses, users RESTART IDENTITY CASCADE'
    );

    // ---- Business 1: barber shop in Kadikoy (Mon-Sat, lunch break, 3 barbers) ----
    const barber = await insertBusiness(client, {
      owner: { name: 'Alex Morgan', email: 'barber@demo.com' },
      business: {
        name: 'Classic Cuts Barbershop',
        slug: 'classic-cuts',
        category: 'barber',
        address: 'Caferaga Mah. Moda Cd. No: 42, Kadikoy, Istanbul',
        phone: '+902165550142',
        bio: 'Traditional barbering with a modern touch. Precision cuts, beard sculpting and hot towel shaves in the heart of Kadikoy.',
        lat: 40.9877,
        lng: 29.0279,
      },
      plan: 'pro',
      staff: [
        ['Alex Morgan', 'Master Barber & Owner'],
        ['Jordan Blake', 'Senior Barber'],
        ['Casey Ruiz', 'Barber'],
      ],
      services: [
        { title: "Men's Haircut", duration: 30, price: 250 },
        { title: 'Beard Trim', duration: 30, price: 150 },
        { title: 'Haircut & Beard Combo', duration: 60, price: 350 },
        { title: 'Hot Towel Shave', duration: 30, price: 200 },
      ],
      hours: [1, 2, 3, 4, 5, 6].map((day) => ({
        day,
        start: '09:00',
        end: day === 6 ? '17:00' : '19:00',
        breakStart: '13:00',
        breakEnd: '14:00',
      })),
    });

    // ---- Business 2: dietitian clinic in Nisantasi (Mon-Fri, 2 dietitians) ----
    const diet = await insertBusiness(client, {
      owner: { name: 'Dr. Emma Collins', email: 'dietitian@demo.com' },
      business: {
        name: 'Balance Nutrition Clinic',
        slug: 'balance-nutrition',
        category: 'dietitian',
        address: 'Tesvikiye Mah. Valikonagi Cd. No: 18/4, Sisli, Istanbul',
        phone: '+902125550188',
        bio: 'Evidence-based nutrition coaching: personalised meal plans, body composition tracking and ongoing support.',
        lat: 41.0489,
        lng: 28.9943,
      },
      staff: [
        ['Dr. Emma Collins', 'Clinical Dietitian & Owner'],
        ['Dr. Noah Bennett', 'Sports Nutritionist'],
      ],
      services: [
        { title: 'Initial Consultation', duration: 60, price: 800 },
        { title: 'Follow-up Session', duration: 30, price: 450 },
        { title: 'Meal Plan Review', duration: 60, price: 600 },
      ],
      hours: [1, 2, 3, 4, 5].map((day) => ({
        day,
        start: '10:00',
        end: '18:00',
        breakStart: '12:30',
        breakEnd: '13:30',
      })),
    });

    // ---- Businesses 3-5: extra Istanbul listings so the explore map and cards look full ----
    const openDays = (start, end, breakStart, breakEnd, days = [1, 2, 3, 4, 5]) =>
      days.map((day) => ({ day, start, end, breakStart, breakEnd }));

    const tailor = await insertBusiness(client, {
      owner: { name: 'Marcus Webb', email: 'tailor@demo.com' },
      business: {
        name: 'Webb & Sons Tailoring',
        slug: 'webb-tailoring',
        category: 'tailor',
        address: 'Sinanpasa Mah. Cayirli Sk. No: 7, Besiktas, Istanbul',
        phone: '+902125550173',
        bio: 'Bespoke suits, shirts and alterations crafted by hand. Fittings by appointment, with fabrics sourced from Italy and England.',
        lat: 41.0422,
        lng: 29.0083,
        accent: '#0f766e',
      },
      staff: [
        ['Marcus Webb', 'Master Tailor & Owner'],
        ['Elena Ross', 'Alterations Specialist'],
      ],
      services: [
        { title: 'Suit Fitting', duration: 60, price: 600 },
        { title: 'Alterations Consultation', duration: 30, price: 150 },
        { title: 'Bespoke Shirt Measurement', duration: 60, price: 400 },
      ],
      hours: openDays('10:00', '18:30', '13:00', '14:00', [1, 2, 3, 4, 5, 6]),
    });

    const beauty = await insertBusiness(client, {
      owner: { name: 'Sofia Laurent', email: 'beauty@demo.com' },
      business: {
        name: 'Luna Beauty Studio',
        slug: 'luna-beauty',
        category: 'beauty',
        address: 'Cihangir Mah. Sormagir Sk. No: 11, Beyoglu, Istanbul',
        phone: '+902125550199',
        bio: 'A calm boutique studio for facials, manicures and lash styling, using cruelty-free products in the heart of Cihangir.',
        lat: 41.0319,
        lng: 28.9835,
        accent: '#db2777',
      },
      plan: 'pro',
      staff: [
        ['Sofia Laurent', 'Lead Esthetician & Owner'],
        ['Maya Quinn', 'Nail Artist'],
        ['Ivy Chen', 'Lash Technician'],
      ],
      services: [
        { title: 'Signature Facial', duration: 60, price: 750 },
        { title: 'Classic Manicure', duration: 30, price: 300 },
        { title: 'Lash Lift & Tint', duration: 60, price: 550 },
        { title: 'Gel Pedicure', duration: 60, price: 450 },
      ],
      hours: openDays('10:00', '19:00', '14:00', '14:30', [1, 2, 3, 4, 5, 6]),
    });

    const clinic = await insertBusiness(client, {
      owner: { name: 'Dr. Daniel Hayes', email: 'clinic@demo.com' },
      business: {
        name: 'Bosphorus Family Clinic',
        slug: 'bosphorus-clinic',
        category: 'clinic',
        address: 'Acibadem Mah. Tekin Sk. No: 24, Uskudar, Istanbul',
        phone: '+902165550121',
        bio: 'Family medicine and preventive care on the Anatolian side. Check-ups, vaccinations and same-week appointments.',
        lat: 41.0071,
        lng: 29.0494,
        accent: '#2563eb',
      },
      staff: [
        ['Dr. Daniel Hayes', 'General Practitioner & Owner'],
        ['Dr. Priya Shah', 'Family Physician'],
      ],
      services: [
        { title: 'General Check-up', duration: 30, price: 500 },
        { title: 'Vaccination', duration: 30, price: 250 },
        { title: 'Health Screening Package', duration: 60, price: 1200 },
      ],
      hours: openDays('09:00', '17:00', '12:00', '13:00'),
    });

    // Platform super admin (manages businesses and plans at /super-admin).
    await client.query(
      "INSERT INTO users (name, email, password_hash, role) VALUES ('Platform Admin', 'admin@demo.com', $1, 'super_admin')",
      [await bcrypt.hash(DEMO_PASSWORD, env.bcryptSaltRounds)]
    );

    // Invoice history for the two businesses that start on Pro (the free ones start with none).
    for (const [biz, brand, last4] of [[barber, 'Visa', '4242'], [beauty, 'Mastercard', '5555']]) {
      for (const monthsBack of [2, 1, 0]) {
        const paidAt = new Date();
        paidAt.setMonth(paidAt.getMonth() - monthsBack, monthsBack === 0 ? paidAt.getDate() : 3);
        paidAt.setHours(10, 0, 0, 0);
        const { rows } = await client.query("SELECT nextval(pg_get_serial_sequence('invoices', 'id')) AS id");
        const id = Number(rows[0].id);
        await client.query(
          `INSERT INTO invoices (id, business_id, invoice_number, plan, description, amount_cents, currency, card_brand, card_last4, paid_at)
           VALUES ($1,$2,$3,'pro','Pro Plan (Monthly)',99000,'TRY',$4,$5,$6)`,
          [id, biz.businessId, `INV-${paidAt.getFullYear()}-${String(id).padStart(4, '0')}`, brand, last4, paidAt]
        );
      }
    }

    // Last 30 days of history for the analytics dashboards (completed / cancelled / no-show mix).
    for (const [i, biz] of [barber, diet, tailor, beauty, clinic].entries()) await insertHistory(client, biz, 1000 + i * 77);

    // Days off: the whole barbershop is closed on a holiday, and one barber is on leave.
    await client.query(
      'INSERT INTO blocked_dates (business_id, staff_id, blocked_date, reason) VALUES ($1,NULL,$2,$3), ($1,$4,$5,$6)',
      [barber.businessId, dateStr(addDays(21)), 'Public holiday', barber.staffIds[2], dateStr(addDays(8)), 'Annual leave']
    );

    // ---- Appointments (relative to today so the calendar always has data). Columns: day, time, service, staff #, client, phone, status, notes ----
    const [haircut, beard, combo, shave] = barber.serviceIds;
    await insertAppointments(
      client,
      barber,
      { [haircut]: 30, [beard]: 30, [combo]: 60, [shave]: 30 },
      { [haircut]: 250, [beard]: 150, [combo]: 350, [shave]: 200 },
      [
        [-14, '10:00', haircut, 0, 'Daniel Reed', '+905551000001', 'completed'],
        [-10, '11:00', combo, 1, 'Michael Brown', '+905551000002', 'completed'],
        [-7, '15:00', beard, 2, 'Daniel Reed', '+905551000001', 'completed'],
        [-3, '09:30', haircut, 0, 'Chris Taylor', '+905551000003', 'completed'],
        [-2, '16:00', shave, 1, 'Michael Brown', '+905551000002', 'cancelled', 'Client cancelled by phone.'],
        [-1, '12:00', haircut, 2, 'Sam Bennett', '+905551000005', 'no_show'],
        [0, '10:00', haircut, 0, 'Ryan Walker', '+905551000004', 'confirmed'],
        [0, '10:00', beard, 1, 'Eric Stone', '+905551000006', 'confirmed'],
        [0, '11:30', combo, 0, 'Daniel Reed', '+905551000001', 'confirmed'],
        [0, '15:00', beard, 2, 'Sam Bennett', '+905551000005', 'confirmed'],
        [1, '09:00', haircut, 1, 'Chris Taylor', '+905551000003', 'confirmed'],
        [1, '14:00', shave, 0, 'Michael Brown', '+905551000002', 'confirmed'],
        [2, '17:00', combo, 2, 'Ryan Walker', '+905551000004', 'confirmed'],
        [4, '10:30', haircut, 1, 'Sam Bennett', '+905551000005', 'confirmed'],
      ]
    );

    const [initial, followUp, review] = diet.serviceIds;
    await insertAppointments(
      client,
      diet,
      { [initial]: 60, [followUp]: 30, [review]: 60 },
      { [initial]: 800, [followUp]: 450, [review]: 600 },
      [
        [-5, '10:00', initial, 0, 'Olivia Hughes', '+905552000001', 'completed'],
        [1, '11:00', followUp, 0, 'Olivia Hughes', '+905552000001', 'confirmed'],
        [1, '14:00', initial, 1, 'Liam Foster', '+905552000002', 'confirmed'],
        [3, '15:30', review, 0, 'Sophia Grant', '+905552000003', 'confirmed'],
      ]
    );

    // ---- Customer accounts, their appointments, favourites and verified reviews ----
    const deniz = await insertCustomer(client, { name: 'Deniz Kaya', email: 'customer@demo.com', phone: '+905551000099' });
    const priya = await insertCustomer(client, { name: 'Priya Nair', email: 'priya@demo.com', phone: '+905553000001' });
    const tom = await insertCustomer(client, { name: 'Tom Reynolds', email: 'tom@demo.com', phone: '+905553000002' });
    const maya = await insertCustomer(client, { name: 'Maya Lindgren', email: 'maya@demo.com', phone: '+905553000003' });

    const BARBER_DAYS = [1, 2, 3, 4, 5, 6];
    const DIET_DAYS = [1, 2, 3, 4, 5];

    // Deniz: completed visits (one will be reviewed, one is still waiting for a review) and an upcoming booking at the barber.
    await insertCustomerAppointment(client, barber, { serviceIdx: 0, staffIdx: 0, customer: deniz, startAt: ts(-20, '10:30'), status: 'completed' });
    const dCombo = await insertCustomerAppointment(client, barber, { serviceIdx: 2, staffIdx: 1, customer: deniz, startAt: ts(-6, '15:00'), status: 'completed' });
    await insertCustomerAppointment(client, barber, { serviceIdx: 0, staffIdx: 0, customer: deniz, startAt: ts(nextOpenDay(5, BARBER_DAYS), '11:00'), status: 'confirmed' });
    // ...a completed visit at the dietitian, one booking starting in 90 minutes (inside the 2-hour window: cannot be changed) and a cancelled one.
    const dInitial = await insertCustomerAppointment(client, diet, { serviceIdx: 0, staffIdx: 0, customer: deniz, startAt: ts(-9, '11:00'), status: 'completed' });
    await insertCustomerAppointment(client, diet, { serviceIdx: 1, staffIdx: 1, customer: deniz, startAt: new Date(Date.now() + 90 * 60000).toISOString(), status: 'confirmed' });
    await insertCustomerAppointment(client, diet, { serviceIdx: 2, staffIdx: 0, customer: deniz, startAt: ts(nextOpenDay(7, DIET_DAYS), '15:30'), status: 'cancelled' });

    const pHaircut = await insertCustomerAppointment(client, barber, { serviceIdx: 0, staffIdx: 1, customer: priya, startAt: ts(-30, '12:00'), status: 'completed' });
    const tShave = await insertCustomerAppointment(client, barber, { serviceIdx: 3, staffIdx: 0, customer: tom, startAt: ts(-25, '16:00'), status: 'completed' });
    const mBeard = await insertCustomerAppointment(client, barber, { serviceIdx: 1, staffIdx: 2, customer: maya, startAt: ts(-18, '17:00'), status: 'completed' });
    const tFollow = await insertCustomerAppointment(client, diet, { serviceIdx: 1, staffIdx: 1, customer: tom, startAt: ts(-12, '14:00'), status: 'completed' });
    const mFacial = await insertCustomerAppointment(client, beauty, { serviceIdx: 0, staffIdx: 0, customer: maya, startAt: ts(-8, '11:00'), status: 'completed' });
    const pFitting = await insertCustomerAppointment(client, tailor, { serviceIdx: 0, staffIdx: 0, customer: priya, startAt: ts(-15, '10:00'), status: 'completed' });

    await insertReview(client, barber, { appointmentId: dCombo, customer: deniz, rating: 5, daysAgo: 5, comment: 'Best combo in Kadikoy. Jordan was precise, friendly and finished right on time. Booking online was effortless.', reply: 'Thank you, Deniz! Jordan will be thrilled to hear that. See you next time.' });
    await insertReview(client, barber, { appointmentId: pHaircut, customer: priya, rating: 5, daysAgo: 28, comment: 'Clean fade and a really relaxed shop. I got my appointment confirmation right away.' });
    await insertReview(client, barber, { appointmentId: tShave, customer: tom, rating: 4, daysAgo: 24, comment: 'Great hot towel shave. Had to wait about ten minutes, but the result was worth it.', reply: 'Thanks for the honest feedback, Tom. We are tightening our schedule so waits like that do not happen again.' });
    await insertReview(client, barber, { appointmentId: mBeard, customer: maya, rating: 5, daysAgo: 16, comment: 'Booked a beard trim for my brother and he loved it. Casey really knows his craft.' });
    await insertReview(client, diet, { appointmentId: dInitial, customer: deniz, rating: 5, daysAgo: 8, comment: 'The initial consultation was thorough and the meal plan is realistic for my schedule. Highly recommended.', reply: 'We are so glad the plan fits your routine, Deniz. Keep going, you are doing great!' });
    await insertReview(client, diet, { appointmentId: tFollow, customer: tom, rating: 4, daysAgo: 10, comment: 'Helpful follow-up with clear next steps. I would love slightly longer sessions.' });
    await insertReview(client, beauty, { appointmentId: mFacial, customer: maya, rating: 5, daysAgo: 7, comment: 'My skin has never looked better. The studio is calm and spotless.' });
    await insertReview(client, tailor, { appointmentId: pFitting, customer: priya, rating: 5, daysAgo: 14, comment: 'A perfect fit on the first try. Marcus pays attention to every detail.' });

    await client.query('INSERT INTO favorites (user_id, business_id) VALUES ($1,$2), ($1,$3)', [deniz.id, barber.businessId, beauty.businessId]);

    // ---- Notifications: a few realistic ones (some unread) so the bell badge shows on first launch ----
    const userIdOf = async (email) => (await client.query('SELECT id FROM users WHERE email = $1', [email])).rows[0].id;
    // Same wording as notificationService.formatWhen ("Fri, Dec 12 at 14:30") so the client can localise it.
    const whenAt = (daysAhead, hhmm) => {
      const d = new Date(Date.now() + daysAhead * 86400000);
      const day = d.toLocaleDateString('en-US', { timeZone: 'Europe/Istanbul', weekday: 'short', month: 'short', day: 'numeric' });
      return `${day} at ${hhmm}`;
    };
    const minsAgo = (m) => new Date(Date.now() - m * 60000);
    const notifications = [
      [await userIdOf('barber@demo.com'), 'booking_created', 'New booking', `New booking: Deniz Kaya booked Men's Haircut for ${whenAt(1, '11:00')}`, '/dashboard/appointments', false, minsAgo(12)],
      [await userIdOf('barber@demo.com'), 'review_received', 'New review', 'New 5★ verified review from Deniz K.', '/dashboard/reviews', false, minsAgo(95)],
      [await userIdOf('barber@demo.com'), 'booking_cancelled', 'Booking cancelled', `Tom Becker cancelled their Hot Towel Shave booking (${whenAt(2, '16:00')})`, '/dashboard/appointments', false, minsAgo(60 * 7)],
      [await userIdOf('barber@demo.com'), 'booking_rescheduled', 'Booking rescheduled', `Priya Shah rescheduled Men's Haircut to ${whenAt(3, '14:30')}`, '/dashboard/appointments', true, minsAgo(60 * 30)],
      [deniz.id, 'booking_created', 'Booking confirmed', `Booking confirmed at Classic Cuts Barbershop: Haircut on ${whenAt(1, '11:00')}`, '/my-appointments', false, minsAgo(14)],
      [deniz.id, 'review_replied', 'Review reply', 'Classic Cuts Barbershop replied to your review', '/book/classic-cuts#reviews', false, minsAgo(60 * 3)],
      [deniz.id, 'booking_status_changed', 'Visit completed', 'Your visit at Balance Nutrition Clinic is complete — leave a verified review!', '/my-appointments?tab=past', true, minsAgo(60 * 26)],
    ];
    for (const [userId, type, title, message, link, isRead, createdAt] of notifications) {
      await client.query(
        'INSERT INTO notifications (user_id, type, title, message, link, is_read, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [userId, type, title, message, link, isRead, createdAt]
      );
    }

    // ---- Financial records for the barber shop: last 6 months ----
    const now = new Date();
    for (let m = 5; m >= 0; m--) {
      const d = (day) => dateStr(new Date(now.getFullYear(), now.getMonth() - m, day));
      const growth = 1 + (5 - m) * 0.06;
      const rows = [
        ['income', Math.round(9000 * growth), 'Haircut & grooming services', d(10)],
        ['income', Math.round(6500 * growth), 'Combo packages & shaves', d(22)],
        ['expense', 6000, 'Shop rent', d(1)],
        ['expense', 1200 + (m % 3) * 150, 'Supplies (razors, towels, products)', d(8)],
        ['expense', 900 + (m % 2) * 200, 'Electricity & water', d(15)],
      ];
      for (const [type, amount, description, date] of rows) {
        await client.query(
          `INSERT INTO financial_records (business_id, type, amount, description, record_date)
           VALUES ($1,$2,$3,$4,$5)`,
          [barber.businessId, type, amount, description, date]
        );
      }
    }

    await client.query('COMMIT');
    console.log('Seed complete.');
    console.log(`  barber@demo.com / ${DEMO_PASSWORD}     -> /book/classic-cuts`);
    console.log(`  customer@demo.com / ${DEMO_PASSWORD}   -> customer portal (/my-appointments)`);
    console.log(`  admin@demo.com / ${DEMO_PASSWORD}      -> super admin panel (/super-admin)`);
    console.log('  Pro plans: Classic Cuts, Luna Beauty. Free plans: the other three.');
    console.log('  tailor@demo.com, beauty@demo.com, clinic@demo.com use the same password.');
    console.log(`  dietitian@demo.com / ${DEMO_PASSWORD}  -> /book/balance-nutrition`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { seed };

if (require.main === module) {
  seed()
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
