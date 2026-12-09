const router = require('express').Router();
const { authenticate, requireSuperAdmin } = require('../middleware/auth');
const controller = require('../controllers/superAdminController');

// Platform administration: super_admin only (owner / customer tokens get 403).
router.use(authenticate, requireSuperAdmin);

router.get('/overview', controller.overview);
router.get('/businesses', controller.listBusinesses);
router.patch('/businesses/:id/status', controller.updateStatus);
router.patch('/businesses/:id/plan', controller.updatePlan);

module.exports = router;
