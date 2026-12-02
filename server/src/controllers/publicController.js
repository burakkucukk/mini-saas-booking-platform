const exploreService = require('../services/exploreService');
const publicBookingService = require('../services/publicBookingService');

async function listBusinesses(req, res) {
  res.json(await exploreService.listBusinesses(req.query));
}

async function getProfile(req, res) {
  res.json(await publicBookingService.getProfile(req.params.slug));
}

async function getSlots(req, res) {
  res.json(await publicBookingService.getSlots(req.params.slug, req.query));
}

async function createAppointment(req, res) {
  res.status(201).json(await publicBookingService.createAppointment(req.params.slug, req.body || {}));
}

module.exports = { listBusinesses, getProfile, getSlots, createAppointment };
