const authService = require('../services/authService');

async function register(req, res) {
  res.status(201).json(await authService.register(req.body || {}));
}

async function registerCustomer(req, res) {
  res.status(201).json(await authService.registerCustomer(req.body || {}));
}

async function login(req, res) {
  res.json(await authService.login(req.body || {}));
}

async function google(req, res) {
  res.json(await authService.googleLogin(req.body || {}));
}

async function me(req, res) {
  res.json(await authService.me(req.user.id));
}

async function changePassword(req, res) {
  res.json(await authService.changePassword(req.user.id, req.body || {}));
}

async function forgotPassword(req, res) {
  res.json(await authService.forgotPassword(req.body || {}));
}

async function resetPassword(req, res) {
  res.json(await authService.resetPassword(req.body || {}));
}

module.exports = { register, registerCustomer, login, google, me, changePassword, forgotPassword, resetPassword };
