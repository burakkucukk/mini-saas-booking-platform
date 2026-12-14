const router = require('express').Router();
const { optionalAuthenticate } = require('../middleware/auth');
const { bookingLimiter } = require('../middleware/rateLimiters');
const controller = require('../controllers/publicController');

// Public (no JWT). The business is resolved from the slug; no tenant id is ever read from the client body.
router.get('/businesses', controller.listBusinesses);
router.get('/:slug',controller.getProfile);
router.get('/:slug/slots', controller.getSlots);
router.get('/:slug/reviews', controller.listReviews);
// Guests can book; a valid customer token additionally links the appointment to that customer.
router.post('/:slug/appointments', bookingLimiter, optionalAuthenticate, controller.createAppointment);

module.exports = router;
