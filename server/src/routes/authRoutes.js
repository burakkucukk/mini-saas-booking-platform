const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiters');
const controller = require('../controllers/authController');

router.post('/register', authLimiter, controller.register);
router.post('/customer/register', controller.registerCustomer);
router.post('/login', authLimiter, controller.login);
router.post('/google', controller.google);
router.post('/change-password', authenticate, controller.changePassword);
router.post('/forgot-password', authLimiter, controller.forgotPassword);
router.post('/reset-password', authLimiter, controller.resetPassword);
router.get('/me', authenticate, controller.me);

module.exports = router;
