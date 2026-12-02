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

async function insertBusiness(client, { owner, business, services, hours }) {
  const hash = await bcrypt.hash(DEMO_PASSWORD, env.bcryptSaltRounds);
  const u = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'owner') RETURNING id`,
    [owner.name, owner.email, hash]
  );
  const b = await client.query(
    `INSERT INTO businesses (name, slug, owner_id) VALUES ($1,$2,$3) RETURNING id`,
    [business.name, business.slug, u.rows[0].id]
  );
  const businessId = b.rows[0].id;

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
  return { businessId, serviceIds };
}

async function insertAppointments(client, businessId, durations, rows) {
  for (const [day, time, serviceId, name, phone, status, notes] of rows) {
    await client.query(
      `INSERT INTO appointments (business_id, service_id, client_name, client_phone, start_at, end_at, status, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [businessId, serviceId, name, phone, ts(day, time), plusMin(day, time, durations[serviceId]), status, notes || null]
    );
  }
}

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'TRUNCATE financial_records, appointments, working_hours, services, businesses, users RESTART IDENTITY CASCADE'
    );

    // ---- Business 1: barber shop (Mon-Sat, lunch break) ----
    const barber = await insertBusiness(client, {
      owner: { name: 'Alex Morgan', email: 'barber@demo.com' },
      business: { name: 'Classic Cuts Barbershop', slug: 'classic-cuts' },
      services: [
        { title: "Men's Haircut", duration: 30, price: 250 },
        { title: 'Beard Trim', duration: 20, price: 150 },
        { title: 'Haircut & Beard Combo', duration: 45, price: 350 },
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

    // ---- Business 2: dietitian (Mon-Fri) ----
    const diet = await insertBusiness(client, {
      owner: { name: 'Dr. Emma Collins', email: 'dietitian@demo.com' },
      business: { name: 'Balance Nutrition Clinic', slug: 'balance-nutrition' },
      services: [
        { title: 'Initial Consultation', duration: 60, price: 800 },
        { title: 'Follow-up Session', duration: 30, price: 450 },
        { title: 'Meal Plan Review', duration: 45, price: 600 },
      ],
      hours: [1, 2, 3, 4, 5].map((day) => ({
        day,
        start: '10:00',
        end: '18:00',
        breakStart: '12:30',
        breakEnd: '13:30',
      })),
    });

    // ---- Appointments (relative to today so the calendar always has data) ----
    const [haircut, beard, combo, shave] = barber.serviceIds;
    await insertAppointments(
      client,
      barber.businessId,
      { [haircut]: 30, [beard]: 20, [combo]: 45, [shave]: 30 },
      [
        [-14, '10:00', haircut, 'Daniel Reed', '+90 555 100 0001', 'completed'],
        [-10, '11:00', combo, 'Michael Brown', '+90 555 100 0002', 'completed'],
        [-7, '15:00', beard, 'Daniel Reed', '+90 555 100 0001', 'completed'],
        [-3, '09:30', haircut, 'Chris Taylor', '+90 555 100 0003', 'completed'],
        [-2, '16:00', shave, 'Michael Brown', '+90 555 100 0002', 'cancelled', 'Client cancelled by phone.'],
        [0, '10:00', haircut, 'Ryan Walker', '+90 555 100 0004', 'confirmed'],
        [0, '11:30', combo, 'Daniel Reed', '+90 555 100 0001', 'confirmed'],
        [0, '15:00', beard, 'Sam Bennett', '+90 555 100 0005', 'confirmed'],
        [1, '09:00', haircut, 'Chris Taylor', '+90 555 100 0003', 'confirmed'],
        [1, '14:00', shave, 'Michael Brown', '+90 555 100 0002', 'confirmed'],
        [2, '17:00', combo, 'Ryan Walker', '+90 555 100 0004', 'confirmed'],
        [4, '10:30', haircut, 'Sam Bennett', '+90 555 100 0005', 'confirmed'],
      ]
    );

    const [initial, followUp, review] = diet.serviceIds;
    await insertAppointments(
      client,
      diet.businessId,
      { [initial]: 60, [followUp]: 30, [review]: 45 },
      [
        [-5, '10:00', initial, 'Olivia Hughes', '+90 555 200 0001', 'completed'],
        [1, '11:00', followUp, 'Olivia Hughes', '+90 555 200 0001', 'confirmed'],
        [1, '14:00', initial, 'Liam Foster', '+90 555 200 0002', 'confirmed'],
        [3, '15:30', review, 'Sophia Grant', '+90 555 200 0003', 'confirmed'],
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
