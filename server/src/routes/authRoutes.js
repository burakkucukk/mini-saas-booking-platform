const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const controller = require('../controllers/authController');

router.post('/register', controller.register);
router.post('/customer/register', controller.registerCustomer);
router.post('/login', controller.login);
router.post('/google', controller.google);
router.post('/change-password', authenticate, controller.changePassword);
router.post('/forgot-password', controller.forgotPassword);
router.post('/reset-password', controller.resetPassword);
router.get('/me', authenticate, controller.me);

module.exports = router;
