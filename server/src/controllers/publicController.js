const publicBookingService = require('../services/publicBookingService');

async function getProfile(req, res) {
  res.json(await publicBookingService.getProfile(req.params.slug));
}

async function getSlots(req, res) {
  res.json(await publicBookingService.getSlots(req.params.slug, req.query));
}

async function createAppointment(req, res) {
  res.status(201).json(await publicBookingService.createAppointment(req.params.slug, req.body || {}));
}

module.exports = { getProfile, getSlots, createAppointment };
