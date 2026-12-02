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

async function insertBusiness(client, { owner, business, staff, services, hours }) {
  const hash = await bcrypt.hash(DEMO_PASSWORD, env.bcryptSaltRounds);
  const u = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'owner') RETURNING id`,
    [owner.name, owner.email, hash]
  );
  const b = await client.query(
    `INSERT INTO businesses (name, slug, owner_id, category, address, phone, bio, latitude, longitude, accent_color)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [business.name, business.slug, u.rows[0].id, business.category, business.address, business.phone, business.bio, business.lat, business.lng, business.accent || '#4f46e5']
  );
  const businessId = b.rows[0].id;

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
  return { businessId, serviceIds, staffIds };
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

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'TRUNCATE notifications, favorites, reviews, financial_records, appointments, blocked_dates, staff, working_hours, services, businesses, users RESTART IDENTITY CASCADE'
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

    await insertBusiness(client, {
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

    await insertBusiness(client, {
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

    await insertBusiness(client, {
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
    console.log('  tailor@demo.com, beauty@demo.com, clinic@demo.com use the same password.');
    console.log(`  dietitian@demo.com / ${DEMO_PASSWORD}  -> /book/balance-nutrition`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
