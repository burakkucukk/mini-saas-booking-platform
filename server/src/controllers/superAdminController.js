const superAdminService = require('../services/superAdminService');
const { idParam } = require('../utils/validators');

const overview = async (req, res) => res.json(await superAdminService.getOverview());

const listBusinesses = async (req, res) => res.json(await superAdminService.listBusinesses(req.query));

const updateStatus = async (req, res) =>
  res.json(await superAdminService.setStatus(idParam(req.params.id), (req.body || {}).status));

const updatePlan = async (req, res) => res.json(await superAdminService.setPlan(idParam(req.params.id), (req.body || {}).plan));

module.exports = { overview, listBusinesses, updateStatus, updatePlan };
