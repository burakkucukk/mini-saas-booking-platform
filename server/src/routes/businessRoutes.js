const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadCover, uploadPhotos } = require('../middleware/upload');
const { blockWritesWhenSuspended } = require('../middleware/businessStatus');
const { uploadLimiter } = require('../middleware/rateLimiters');
const controller = require('../controllers/businessController');

// Every /api/business/* route is owner-only.
router.use(authenticate, requireRole('owner'), blockWritesWhenSuspended);

router.get('/profile', controller.getProfile);
router.put('/profile', controller.updateProfile);
router.post('/cover', uploadLimiter, uploadCover, controller.uploadCover);
router.delete('/cover', controller.removeCover);
router.post('/photos', uploadLimiter, uploadPhotos, controller.addPhotos);
router.patch('/photos/reorder', controller.reorderPhotos);
router.patch('/photos/:id/cover', controller.setPhotoCover);
router.delete('/photos/:id', controller.removePhoto);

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

router.get('/dashboard', controller.getDashboard);
router.get('/waitlist', controller.listWaitlist);

router.get('/appointments', controller.listAppointments);
router.post('/appointments', controller.createAppointment);
router.patch('/appointments/:id/status', controller.updateAppointmentStatus);
router.patch('/appointments/:id/notes', controller.updateAppointmentNotes);

router.get('/reviews', controller.listReviews);
router.patch('/reviews/:id/reply', controller.replyToReview);

router.get('/customers', controller.listCustomers);
router.get('/customers/:phone/appointments', controller.getCustomerAppointments);

router.get('/billing', controller.getBilling);
router.post('/billing/plan', controller.changePlan);

router.get('/analytics', controller.getAnalytics);
router.get('/export/appointments.csv', controller.exportAppointments);
router.get('/export/customers.csv', controller.exportCustomers);

module.exports = router;
