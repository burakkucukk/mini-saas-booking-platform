const serviceService = require('../services/serviceService');
const scheduleService = require('../services/scheduleService');
const { idParam } = require('../utils/validators');

// businessId always comes from the verified JWT (req.user), never from the client.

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

module.exports = { listServices, createService, updateService, deleteService, getSchedule, updateSchedule };
