const AppError = require('../utils/AppError');
const { nowInZone, parseDate, zonedToUtc } = require('../utils/time');
const { toCsv } = require('../utils/csv');
const analyticsRepo = require('../repositories/analyticsRepository');
const appointmentRepo = require('../repositories/appointmentRepository');

const RANGE_DAYS = { '7d': 7, '30d': 30, '90d': 90, all: null };
const WEEKLY_AFTER_DAYS = 60; // wider spans are grouped by week to keep charts readable
const DAY_MS = 86400000;

const round = (n, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;
const pct = (part, whole) => (whole ? round((part / whole) * 100, 1) : 0);

const addDays = (dateStr, n) => new Date(Date.parse(`${dateStr}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);

function parseRange(value) {
  const key = value === undefined || value === '' ? '30d' : value;
  if (!(key in RANGE_DAYS)) throw AppError.badRequest("range must be one of 7d, 30d, 90d, all.");
  return key;
}

/** First local date covered by the range (null = all time) and the UTC instant it starts. */
function rangeStart(key, now = new Date()) {
  const days = RANGE_DAYS[key];
  if (days === null) return { date: null, since: null };
  const date = addDays(nowInZone(now).date, -(days - 1));
  return { date, since: zonedToUtc(parseDate(date), 0) };
}

/** Monday of the week containing `dateStr`. */
function weekStart(dateStr) {
  const dow = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  return addDays(dateStr, -((dow + 6) % 7));
}

/**
 * Fills gaps with zeros and returns { granularity, points: [{ date, bookings, revenue }] }.
 * Spans longer than 60 days are bucketed per week (date = Monday of the week).
 */
function buildTrend(rows, fromDate, toDate) {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const lastRow = rows.length ? rows[rows.length - 1].date : toDate;
  const start = fromDate || (rows.length ? rows[0].date : toDate);
  const end = lastRow > toDate ? lastRow : toDate;
  const granularity = daysBetween(start, end) + 1 > WEEKLY_AFTER_DAYS ? 'week' : 'day';

  const buckets = new Map();
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const key = granularity === 'week' ? weekStart(d) : d;
    const row = byDate.get(d);
    const bucket = buckets.get(key) || { date: key, bookings: 0, revenue: 0 };
    if (row) {
      bucket.bookings += row.bookings;
      bucket.revenue = round(bucket.revenue + row.revenue);
    }
    buckets.set(key, bucket);
  }
  return { granularity, points: [...buckets.values()] };
}

/** Bookings per hour of day, zero-filled between the earliest/latest hour (at least 09:00-18:00). */
function buildPeakHours(rows) {
  const counts = new Map(rows.map((r) => [r.hour, r.bookings]));
  const hours = rows.map((r) => r.hour);
  const from = Math.min(9, ...hours);
  const to = Math.max(18, ...hours);
  const out = [];
  for (let hour = from; hour <= to; hour += 1) {
    out.push({ hour, label: `${String(hour).padStart(2, '0')}:00`, bookings: counts.get(hour) || 0 });
  }
  return out;
}

function buildSummary(totals) {
  const by = Object.fromEntries(totals.map((t) => [t.status, t]));
  const get = (status) => by[status] || { count: 0, revenue: 0 };
  const totalBookings = totals.reduce((sum, t) => sum + t.count, 0);
  const completed = get('completed');
  return {
    totalRevenue: round(completed.revenue),
    expectedRevenue: round(get('confirmed').revenue),
    totalBookings,
    completedCount: completed.count,
    cancelledCount: get('cancelled').count,
    noShowCount: get('no_show').count,
    completionRate: pct(completed.count, totalBookings),
    cancellationRate: pct(get('cancelled').count, totalBookings),
    noShowRate: pct(get('no_show').count, totalBookings),
    averageTicket: completed.count ? round(completed.revenue / completed.count) : 0,
  };
}

async function getAnalytics(businessId, rawRange) {
  const range = parseRange(rawRange);
  const { date: fromDate, since } = rangeStart(range);
  const [totals, daily, staffPerformance, topServices, peak] = await Promise.all([
    analyticsRepo.statusTotals(businessId, since),
    analyticsRepo.dailyTrend(businessId, since),
    analyticsRepo.staffPerformance(businessId, since),
    analyticsRepo.topServices(businessId, since, 5),
    analyticsRepo.peakHours(businessId, since),
  ]);
  const trend = buildTrend(daily, fromDate, nowInZone().date);
  return {
    range,
    summary: buildSummary(totals),
    trend: trend.points,
    trendGranularity: trend.granularity,
    staffPerformance,
    topServices,
    peakHours: buildPeakHours(peak),
  };
}

const STATUS_LABEL = { confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show' };

async function exportAppointmentsCsv(businessId) {
  const rows = await analyticsRepo.listForExport(businessId, null);
  return toCsv(
    ['ID', 'Date', 'Start', 'End', 'Client', 'Phone', 'Service', 'Staff', 'Status', 'Price (TRY)', 'Client Notes', 'Business Notes'],
    rows.map((r) => [
      r.id, r.date, r.start_time, r.end_time, r.client_name, r.client_phone, r.service_title, r.staff_name,
      STATUS_LABEL[r.status] || r.status, Number(r.price_snapshot).toFixed(2), r.notes, r.business_notes,
    ])
  );
}

async function exportCustomersCsv(businessId) {
  const customers = await appointmentRepo.listCustomers(businessId, { name: '', phoneDigits: '' });
  return toCsv(
    ['Name', 'Phone', 'Total Appointments', 'Completed', 'Cancelled', 'No-shows', 'Total Spent (TRY)', 'Last Visit', 'Next Booking'],
    customers.map((c) => [
      c.name, c.phone, c.totalAppointments, c.completedCount, c.cancelledCount, c.noShowCount,
      c.totalSpent.toFixed(2), c.lastVisit, c.nextBooking,
    ])
  );
}

module.exports = {
  getAnalytics, exportAppointmentsCsv, exportCustomersCsv,
  // pure helpers (unit-tested)
  parseRange, rangeStart, buildTrend, buildPeakHours, buildSummary,
};
