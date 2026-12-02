const router = require('express').Router();
const controller = require('../controllers/publicController');

// Public (no JWT). The business is resolved from the slug; no tenant id is ever read from the client body.
router.get('/businesses', controller.listBusinesses);
router.get('/:slug',controller.getProfile);
router.get('/:slug/slots', controller.getSlots);
router.post('/:slug/appointments', controller.createAppointment);

module.exports = router;
