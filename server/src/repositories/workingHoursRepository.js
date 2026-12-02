const { query } = require('../config/db');

const run = (db, text, params) => (db ? db.query(text, params) : query(text, params));

const hhmm = (t) => (t ? t.slice(0, 5) : null);

const toModel = (r) => ({
  dayOfWeek: r.day_of_week,
  startTime: hhmm(r.start_time),
  endTime: hhmm(r.end_time),
  breakStart: hhmm(r.break_start),
  breakEnd: hhmm(r.break_end),
});

async function listByBusiness(businessId) {
  const { rows } = await query(
    `SELECT day_of_week, start_time, end_time, break_start, break_end
     FROM working_hours WHERE business_id = $1 ORDER BY day_of_week`,
    [businessId]
  );
  return rows.map(toModel);
}

async function findByDay(businessId, dayOfWeek) {
  const { rows } = await query(
    `SELECT day_of_week, start_time, end_time, break_start, break_end
     FROM working_hours WHERE business_id = $1 AND day_of_week = $2`,
    [businessId, dayOfWeek]
  );
  return rows[0] ? toModel(rows[0]) : null;
}

async function insert(db, businessId, day) {
  await run(
    db,
    `INSERT INTO working_hours (business_id, day_of_week, start_time, end_time, break_start, break_end)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [businessId, day.dayOfWeek, day.startTime, day.endTime, day.breakStart || null, day.breakEnd || null]
  );
}

async function deleteAll(db, businessId) {
  await run(db, 'DELETE FROM working_hours WHERE business_id = $1', [businessId]);
}

module.exports = { listByBusiness, findByDay, insert, deleteAll };
