const { query } = require('../config/db');

const SELECT = `
  SELECT w.id, w.business_id, w.service_id, w.staff_id, to_char(w.target_date, 'YYYY-MM-DD') AS target_date,
         w.status, w.notified_at, w.created_at,
         b.name AS business_name, b.slug AS business_slug,
         sv.title AS service_title, st.name AS staff_name
  FROM waitlist_entries w
  JOIN businesses b ON b.id = w.business_id
  JOIN services sv ON sv.id = w.service_id
  LEFT JOIN staff st ON st.id = w.staff_id`;

const toModel = (r) => ({
  id: r.id,
  status: r.status,
  targetDate: r.target_date,
  notifiedAt: r.notified_at,
  createdAt: r.created_at,
  business: { id: r.business_id, name: r.business_name, slug: r.business_slug },
  service: { id: r.service_id, title: r.service_title },
  staff: r.staff_id ? { id: r.staff_id, name: r.staff_name } : null,
});

async function findById(id) {
  const { rows } = await query(`${SELECT} WHERE w.id = $1`, [id]);
  return rows[0] ? toModel(rows[0]) : null;
}

/** Inserts an active entry; returns null when the customer already has an identical active one. */
async function insertActive({ businessId, customerId, serviceId, staffId, targetDate }) {
  const { rows } = await query(
    `INSERT INTO waitlist_entries (business_id, customer_id, service_id, staff_id, target_date)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (business_id, customer_id, service_id, target_date) WHERE status = 'active' DO NOTHING
     RETURNING id`,
    [businessId, customerId, serviceId, staffId, targetDate]
  );
  return rows[0] ? rows[0].id : null;
}

/** Active entries plus entries notified within the last 7 days, soonest date first (today and later only). */
async function listForCustomer(customerId, today) {
  const { rows } = await query(
    `${SELECT}
     WHERE w.customer_id = $1 AND w.target_date >= $2::date
       AND (w.status = 'active' OR (w.status = 'notified' AND w.notified_at >= NOW() - INTERVAL '7 days'))
     ORDER BY w.target_date, w.id`,
    [customerId, today]
  );
  return rows.map(toModel);
}

/** Cancels one of the customer's own entries; false when it is not theirs or no longer active/notified. */
async function cancelForCustomer(customerId, id) {
  const { rowCount } = await query(
    "UPDATE waitlist_entries SET status = 'cancelled' WHERE id = $2 AND customer_id = $1 AND status <> 'cancelled'",
    [customerId, id]
  );
  return rowCount > 0;
}

/** The customer booked that day: closes their open entries (any service) for this business. */
async function cancelForBooking({ businessId, customerId, targetDate }) {
  await query(
    `UPDATE waitlist_entries SET status = 'cancelled'
     WHERE business_id = $1 AND customer_id = $2 AND target_date = $3::date AND status IN ('active', 'notified')`,
    [businessId, customerId, targetDate]
  );
}

/** Active entries of one business from `today` on, soonest date first (owner view: no contact details). */
async function listActiveForBusiness(businessId, today) {
  const { rows } = await query(
    `SELECT w.id, to_char(w.target_date, 'YYYY-MM-DD') AS target_date, w.created_at,
            sv.title AS service_title, st.name AS staff_name, u.name AS customer_name
     FROM waitlist_entries w
     JOIN services sv ON sv.id = w.service_id
     JOIN users u ON u.id = w.customer_id
     LEFT JOIN staff st ON st.id = w.staff_id
     WHERE w.business_id = $1 AND w.status = 'active' AND w.target_date >= $2::date
     ORDER BY w.target_date, w.created_at, w.id`,
    [businessId, today]
  );
  return rows.map((r) => ({
    id: r.id,
    targetDate: r.target_date,
    serviceTitle: r.service_title,
    staffName: r.staff_name,
    customerName: r.customer_name,
    createdAt: r.created_at,
  }));
}

/**
 * Atomically flips matching active entries to 'notified' and returns who must be told.
 * A staff-specific entry matches only that staff member; staff_id NULL matches any freed staff member.
 */
async function claimMatching({ businessId, targetDate, staffId, excludeCustomerId }) {
  const { rows } = await query(
    `UPDATE waitlist_entries SET status = 'notified', notified_at = NOW()
     WHERE business_id = $1 AND target_date = $2::date AND status = 'active'
       AND (staff_id IS NULL OR staff_id = $3)
       AND ($4::int IS NULL OR customer_id <> $4)
     RETURNING id, customer_id`,
    [businessId, targetDate, staffId, excludeCustomerId || null]
  );
  return rows.map((r) => ({ id: r.id, customerId: r.customer_id }));
}

module.exports = { findById, insertActive, listForCustomer, cancelForCustomer, cancelForBooking, listActiveForBusiness, claimMatching };
