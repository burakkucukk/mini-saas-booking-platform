const appointmentRepo = require('../repositories/appointmentRepository');
const serviceRepo = require('../repositories/serviceRepository');
const staffRepo = require('../repositories/staffRepository');

const UPCOMING_LIMIT = 6;

async function getDashboard(businessId) {
  const [stats, upcoming, services, staff] = await Promise.all([
    appointmentRepo.dashboardStats(businessId),
    appointmentRepo.listUpcoming(businessId, UPCOMING_LIMIT),
    serviceRepo.listByBusiness(businessId),
    staffRepo.listActive(businessId),
  ]);
  return {
    todayCount: stats.todayCount,
    upcomingCount: stats.upcomingCount,
    monthRevenue: stats.monthRevenue,
    activeServices: services.length,
    activeStaff: staff.length,
    upcoming,
  };
}

module.exports = { getDashboard };
