const exploreService = require('../services/exploreService');
const reviewService = require('../services/reviewService');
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
  const customerId = req.user && req.user.role === 'customer' ? req.user.id : null;
  res.status(201).json(await publicBookingService.createAppointment(req.params.slug, req.body || {}, customerId));
}

async function listReviews(req, res) {
  res.json(await reviewService.listPublic(req.params.slug));
}

module.exports = { listReviews, listBusinesses, getProfile, getSlots, createAppointment };
