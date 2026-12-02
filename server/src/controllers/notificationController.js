const notificationService = require('../services/notificationService');
const { idParam } = require('../utils/validators');

// The user id always comes from the verified JWT (req.user.id), never from the client.

async function list(req, res) {
  res.json(await notificationService.list(req.user.id, req.query));
}

async function markRead(req, res) {
  res.json(await notificationService.markRead(req.user.id, idParam(req.params.id)));
}

async function markAllRead(req, res) {
  res.json(await notificationService.markAllRead(req.user.id));
}

async function remove(req, res) {
  res.json(await notificationService.remove(req.user.id, idParam(req.params.id)));
}

module.exports = { list, markRead, markAllRead, remove };
