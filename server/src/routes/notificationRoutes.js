const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const controller = require('../controllers/notificationController');

// Both roles (owner, customer) have their own inbox; every query is scoped by the JWT user id.
router.use(authenticate);

router.get('/', controller.list);
// Registered before '/:id/read' so "read-all" is never parsed as an id.
router.patch('/read-all', controller.markAllRead);
router.patch('/:id/read', controller.markRead);
router.delete('/:id', controller.remove);

module.exports = router;
