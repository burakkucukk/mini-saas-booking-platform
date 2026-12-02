const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const controller = require('../controllers/businessController');

// Every /api/business/* route is owner-only.
router.use(authenticate, requireRole('owner'));

router.get('/schedule', controller.getSchedule);
router.put('/schedule', controller.updateSchedule);

router.get('/services', controller.listServices);
router.post('/services', controller.createService);
router.put('/services/:id', controller.updateService);
router.delete('/services/:id', controller.deleteService);

router.get('/staff', controller.listStaff);
router.post('/staff', controller.createStaff);
router.put('/staff/:id', controller.updateStaff);
router.delete('/staff/:id', controller.deleteStaff);

router.get('/blocked-dates', controller.listBlockedDates);
router.post('/blocked-dates', controller.createBlockedDate);
router.delete('/blocked-dates/:id', controller.deleteBlockedDate);

module.exports = router;
