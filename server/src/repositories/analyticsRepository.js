const { query } = require('../config/db');

// Every function requires businessId; `since` is a UTC Date or null (all time).
// The pool session time zone is Europe/Istanbul, so ::date and EXTRACT(HOUR) are local to the business.
const IN_RANGE = '($2::timestamptz IS NULL OR a.start_at >= $2)';

async function statusTotals(businessId, since) {
  const { rows } = await query(
    `SELECT a.status, COUNT(*)::int AS n, COALESCE(SUM(a.price_snapshot), 0) AS revenue
     FROM appointments a WHERE a.business_id = $1 AND ${IN_RANGE} GROUP BY a.status`,
    [businessId, since]
  );
  return rows.map((r) => ({ status: r.status, count: r.n, revenue: Number(r.revenue) }));
}

/** Per local day: kept (non-cancelled) bookings and completed revenue. */
async function dailyTrend(businessId, since) {
  const { rows } = await query(
    `SELECT to_char(a.start_at::date, 'YYYY-MM-DD') AS day,
            COUNT(*) FILTER (WHERE a.status <> 'cancelled')::int AS bookings,
            COALESCE(SUM(a.price_snapshot) FILTER (WHERE a.status = 'completed'), 0) AS revenue
     FROM appointments a WHERE a.business_id = $1 AND ${IN_RANGE}
     GROUP BY a.start_at::date ORDER BY a.start_at::date`,
    [businessId, since]
  );
  return rows.map((r) => ({ date: r.day, bookings: r.bookings, revenue: Number(r.revenue) }));
}

async function staffPerformance(businessId, since) {
  const { rows } = await query(
    `SELECT s.id, s.name, s.title,
            COUNT(a.id) FILTER (WHERE a.status <> 'cancelled')::int AS total,
            COUNT(a.id) FILTER (WHERE a.status = 'completed')::int AS completed,
            COALESCE(SUM(a.price_snapshot) FILTER (WHERE a.status = 'completed'), 0) AS revenue
     FROM staff s
     LEFT JOIN appointments a ON a.staff_id = s.id AND a.business_id = s.business_id AND ${IN_RANGE}
     WHERE s.business_id = $1
     GROUP BY s.id, s.name, s.title, s.is_active
     HAVING s.is_active OR COUNT(a.id) > 0
     ORDER BY revenue DESC, completed DESC, s.name`,
    [businessId, since]
  );
  return rows.map((r) => ({
    staffId: r.id,
    name: r.name,
    title: r.title,
    totalAppointments: r.total,
    completedAppointments: r.completed,
    revenue: Number(r.revenue),
  }));
}

async function topServices(businessId, since, limit) {
  const { rows } = await query(
    `SELECT sv.id, sv.title,
            COUNT(a.id) FILTER (WHERE a.status <> 'cancelled')::int AS bookings,
            COALESCE(SUM(a.price_snapshot) FILTER (WHERE a.status = 'completed'), 0) AS revenue
     FROM services sv
     JOIN appointments a ON a.service_id = sv.id AND a.business_id = sv.business_id AND ${IN_RANGE}
     WHERE sv.business_id = $1
     GROUP BY sv.id, sv.title
     HAVING COUNT(a.id) FILTER (WHERE a.status <> 'cancelled') > 0
     ORDER BY bookings DESC, revenue DESC, sv.title LIMIT $3`,
    [businessId, since, limit]
  );
  return rows.map((r) => ({ serviceId: r.id, title: r.title, bookings: r.bookings, revenue: Number(r.revenue) }));
}

async function peakHours(businessId, since) {
  const { rows } = await query(
    `SELECT EXTRACT(HOUR FROM a.start_at)::int AS hour, COUNT(*)::int AS bookings
     FROM appointments a
     WHERE a.business_id = $1 AND a.status <> 'cancelled' AND ${IN_RANGE}
     GROUP BY 1 ORDER BY 1`,
    [businessId, since]
  );
  return rows;
}

/** Every appointment of the business (optionally from `since`) with joined names, for CSV export. */
async function listForExport(businessId, since) {
  const { rows } = await query(
    `SELECT a.id, a.start_at, a.end_at, a.client_name, a.client_phone, a.status, a.price_snapshot, a.notes, a.business_notes,
            sv.title AS service_title, st.name AS staff_name,
            to_char(a.start_at, 'YYYY-MM-DD') AS date, to_char(a.start_at, 'HH24:MI') AS start_time, to_char(a.end_at, 'HH24:MI') AS end_time
     FROM appointments a
     JOIN services sv ON sv.id = a.service_id AND sv.business_id = a.business_id
     LEFT JOIN staff st ON st.id = a.staff_id AND st.business_id = a.business_id
     WHERE a.business_id = $1 AND ${IN_RANGE}
     ORDER BY a.start_at DESC, a.id DESC`,
    [businessId, since]
  );
  return rows;
}

module.exports = { statusTotals, dailyTrend, staffPerformance, topServices, peakHours, listForExport };
