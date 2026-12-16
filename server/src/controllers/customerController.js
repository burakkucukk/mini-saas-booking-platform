const customerAppointmentService = require('../services/customerAppointmentService');
const favoriteService = require('../services/favoriteService');
const reviewService = require('../services/reviewService');
const waitlistService = require('../services/waitlistService');
const { idParam } = require('../utils/validators');

// The customer id always comes from the verified JWT (req.user.id), never from the client.

async function listAppointments(req, res) {
  res.json(await customerAppointmentService.list(req.user.id));
}

async function cancelAppointment(req, res) {
  res.json(await customerAppointmentService.cancel(req.user.id, idParam(req.params.id)));
}

async function rescheduleAppointment(req, res) {
  res.json(await customerAppointmentService.reschedule(req.user.id, idParam(req.params.id), req.body || {}));
}

async function listFavorites(req, res) {
  res.json(await favoriteService.list(req.user.id));
}

async function addFavorite(req, res) {
  res.status(201).json(await favoriteService.add(req.user.id, req.params.businessId));
}

async function removeFavorite(req, res) {
  res.json(await favoriteService.remove(req.user.id, req.params.businessId));
}

async function createReview(req, res) {
  res.status(201).json(await reviewService.create(req.user.id, req.body || {}));
}

async function joinWaitlist(req, res) {
  res.status(201).json(await waitlistService.join(req.user.id, req.body || {}));
}

async function listWaitlist(req, res) {
  res.json(await waitlistService.list(req.user.id));
}

async function leaveWaitlist(req, res) {
  res.json(await waitlistService.leave(req.user.id, idParam(req.params.id)));
}

module.exports = { listAppointments, cancelAppointment, rescheduleAppointment, listFavorites, addFavorite, removeFavorite, createReview, joinWaitlist, listWaitlist, leaveWaitlist };
