const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const controller = require('../controllers/customerController');

// Every /api/customer/* route is customer-only.
router.use(authenticate, requireRole('customer'));

router.get('/appointments', controller.listAppointments);
router.patch('/appointments/:id/cancel', controller.cancelAppointment);
router.patch('/appointments/:id/reschedule', controller.rescheduleAppointment);

router.get('/favorites', controller.listFavorites);
router.post('/favorites/:businessId', controller.addFavorite);
router.delete('/favorites/:businessId', controller.removeFavorite);

router.post('/waitlist', controller.joinWaitlist);
router.get('/waitlist', controller.listWaitlist);
router.delete('/waitlist/:id', controller.leaveWaitlist);

router.post('/reviews', controller.createReview);

module.exports = router;
