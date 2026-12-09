const { query } = require('../config/db');

const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');

async function platformTotals() {
  const { rows } = await query(
    `SELECT (SELECT COUNT(*) FROM businesses)::int AS businesses,
            (SELECT COUNT(*) FROM businesses WHERE status = 'active')::int AS active,
            (SELECT COUNT(*) FROM businesses WHERE status = 'suspended')::int AS suspended,
            (SELECT COUNT(*) FROM businesses WHERE plan = 'free')::int AS free_plans,
            (SELECT COUNT(*) FROM businesses WHERE plan = 'pro')::int AS pro_plans,
            (SELECT COUNT(*) FROM businesses WHERE plan = 'pro' AND status = 'active')::int AS active_pro,
            (SELECT COUNT(*) FROM users WHERE role = 'customer')::int AS customers,
            (SELECT COUNT(*) FROM appointments)::int AS appointments`
  );
  return rows[0];
}

/** Non-cancelled appointments per local day for the last `days` days (including today). */
async function bookingVolume(days) {
  const { rows } = await query(
    `SELECT to_char(d.day, 'YYYY-MM-DD') AS date, COUNT(a.id)::int AS bookings
     FROM generate_series(CURRENT_DATE - ($1::int - 1), CURRENT_DATE, interval '1 day') AS d(day)
     LEFT JOIN appointments a ON a.start_at::date = d.day::date AND a.status <> 'cancelled'
     GROUP BY d.day ORDER BY d.day`,
    [days]
  );
  return rows;
}

async function listBusinesses({ search, plan, status }) {
  const params = [];
  const where = [];
  if (search) {
    const p = `$${params.push(`%${escapeLike(search)}%`)}`;
    where.push(`(b.name ILIKE ${p} OR b.slug ILIKE ${p} OR u.name ILIKE ${p} OR u.email ILIKE ${p})`);
  }
  if (plan) where.push(`b.plan = $${params.push(plan)}`);
  if (status) where.push(`b.status = $${params.push(status)}`);

  const { rows } = await query(
    `SELECT b.id, b.name, b.slug, b.category, b.plan, b.status,
            u.name AS owner_name, u.email AS owner_email,
            (SELECT COUNT(*) FROM staff WHERE business_id = b.id AND is_active)::int AS staff_count,
            (SELECT COUNT(*) FROM services WHERE business_id = b.id)::int AS service_count,
            (SELECT COUNT(*) FROM appointments WHERE business_id = b.id)::int AS appointment_count,
            COALESCE((SELECT SUM(price_snapshot) FROM appointments WHERE business_id = b.id AND status = 'completed'), 0) AS completed_revenue
     FROM businesses b JOIN users u ON u.id = b.owner_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY b.name`,
    params
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    category: r.category,
    plan: r.plan,
    status: r.status,
    ownerName: r.owner_name,
    ownerEmail: r.owner_email,
    staffCount: r.staff_count,
    serviceCount: r.service_count,
    appointmentCount: r.appointment_count,
    completedRevenue: Number(r.completed_revenue),
  }));
}

// Two explicit statements instead of an interpolated column name: no dynamic SQL at all.
async function updateStatus(id, status) {
  const { rowCount } = await query('UPDATE businesses SET status = $2 WHERE id = $1', [id, status]);
  return rowCount > 0;
}

async function updatePlan(id, plan) {
  const { rowCount } = await query('UPDATE businesses SET plan = $2 WHERE id = $1', [id, plan]);
  return rowCount > 0;
}

module.exports = { platformTotals, bookingVolume, listBusinesses, updateStatus, updatePlan };
