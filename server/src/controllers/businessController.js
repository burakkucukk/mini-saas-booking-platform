const serviceService = require('../services/serviceService');
const scheduleService = require('../services/scheduleService');
const staffService = require('../services/staffService');
const blockedDateService = require('../services/blockedDateService');
const appointmentService = require('../services/businessAppointmentService');
const customerService = require('../services/customerService');
const dashboardService = require('../services/dashboardService');
const reviewService = require('../services/reviewService');
const profileService = require('../services/profileService');
const billingService = require('../services/billingService');
const analyticsService = require('../services/analyticsService');
const waitlistService = require('../services/waitlistService');
const { idParam } = require('../utils/validators');

// businessId always comes from the verified JWT (req.user), never from the client.

async function getProfile(req, res) {
  res.json({ business: await profileService.getProfile(req.user.businessId) });
}

async function updateProfile(req, res) {
  res.json({ business: await profileService.updateProfile(req.user.businessId, req.body || {}) });
}

async function uploadCover(req, res) {
  res.json({ business: await profileService.setCover(req.user.businessId, req.file) });
}

async function addPhotos(req, res) {
  res.status(201).json({ business: await profileService.addPhotos(req.user.businessId, req.files) });
}

async function setPhotoCover(req, res) {
  res.json({ business: await profileService.setPhotoCover(req.user.businessId, idParam(req.params.id)) });
}

async function reorderPhotos(req, res) {
  res.json({ business: await profileService.reorderPhotos(req.user.businessId, (req.body || {}).photoIds) });
}

async function removePhoto(req, res) {
  res.json({ business: await profileService.removePhoto(req.user.businessId, idParam(req.params.id)) });
}

async function removeCover(req, res) {
  res.json({ business: await profileService.removeCover(req.user.businessId) });
}

async function listServices(req, res) {
  res.json({ services: await serviceService.list(req.user.businessId) });
}

async function createService(req, res) {
  res.status(201).json({ service: await serviceService.create(req.user.businessId, req.body || {}) });
}

async function updateService(req, res) {
  const service = await serviceService.update(req.user.businessId, idParam(req.params.id), req.body || {});
  res.json({ service });
}

async function deleteService(req, res) {
  await serviceService.remove(req.user.businessId, idParam(req.params.id));
  res.status(204).end();
}

async function getSchedule(req, res) {
  res.json({ days: await scheduleService.getSchedule(req.user.businessId) });
}

async function updateSchedule(req, res) {
  res.json({ days: await scheduleService.updateSchedule(req.user.businessId, req.body) });
}

async function listStaff(req, res) {
  res.json({ staff: await staffService.list(req.user.businessId) });
}

async function createStaff(req, res) {
  res.status(201).json({ staff: await staffService.create(req.user.businessId, req.body || {}) });
}

async function updateStaff(req, res) {
  res.json({ staff: await staffService.update(req.user.businessId, idParam(req.params.id), req.body || {}) });
}

async function deleteStaff(req, res) {
  const result = await staffService.remove(req.user.businessId, idParam(req.params.id));
  if (result.deactivated) return res.json(result);
  res.status(204).end();
}

async function listBlockedDates(req, res) {
  res.json({ blockedDates: await blockedDateService.list(req.user.businessId) });
}

async function createBlockedDate(req, res) {
  res.status(201).json({ blockedDate: await blockedDateService.create(req.user.businessId, req.body || {}) });
}

async function deleteBlockedDate(req, res) {
  await blockedDateService.remove(req.user.businessId, idParam(req.params.id));
  res.status(204).end();
}

async function getDashboard(req, res) {
  res.json(await dashboardService.getDashboard(req.user.businessId));
}

async function listWaitlist(req, res) {
  res.json(await waitlistService.listForBusiness(req.user.businessId));
}

async function listAppointments(req, res) {
  res.json(await appointmentService.list(req.user.businessId, req.query));
}

async function createAppointment(req, res) {
  res.status(201).json(await appointmentService.createWalkIn(req.user.businessId, req.body || {}));
}

async function updateAppointmentStatus(req, res) {
  res.json(await appointmentService.updateStatus(req.user.businessId, idParam(req.params.id), (req.body || {}).status));
}

async function updateAppointmentNotes(req, res) {
  res.json(await appointmentService.updateNotes(req.user.businessId, idParam(req.params.id), req.body || {}));
}

async function listCustomers(req, res) {
  res.json(await customerService.list(req.user.businessId, req.query.search));
}

async function getCustomerAppointments(req, res) {
  res.json(await customerService.history(req.user.businessId, req.params.phone));
}

async function listReviews(req, res) {
  res.json(await reviewService.listForOwner(req.user.businessId));
}

async function replyToReview(req, res) {
  res.json(await reviewService.reply(req.user.businessId, req.params.id, req.body || {}));
}

async function getBilling(req, res) {
  res.json(await billingService.getBilling(req.user.businessId));
}

async function changePlan(req, res) {
  res.json(await billingService.changePlan(req.user.businessId, req.body || {}));
}

async function getAnalytics(req, res) {
  res.json(await analyticsService.getAnalytics(req.user.businessId, req.query.range));
}

function sendCsv(res, filename, csv) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(csv);
}

async function exportAppointments(req, res) {
  sendCsv(res, 'appointments.csv', await analyticsService.exportAppointmentsCsv(req.user.businessId));
}

async function exportCustomers(req, res) {
  sendCsv(res, 'customers.csv', await analyticsService.exportCustomersCsv(req.user.businessId));
}

module.exports = { getBilling, changePlan, getAnalytics, exportAppointments, exportCustomers, listReviews, replyToReview,
  getProfile, updateProfile, uploadCover, removeCover, addPhotos, setPhotoCover, reorderPhotos, removePhoto,
  getDashboard, listWaitlist, listAppointments, createAppointment, updateAppointmentStatus, updateAppointmentNotes,
  listCustomers, getCustomerAppointments,
  listServices, createService, updateService, deleteService,
  getSchedule, updateSchedule,
  listStaff, createStaff, updateStaff, deleteStaff,
  listBlockedDates, createBlockedDate, deleteBlockedDate,
};
