const express = require('express');
const { protect } = require('../middleware/auth');
const notificationController = require('../controllers/notificationController');

const router = express.Router();
router.use(protect);

router.get('/', notificationController.listMine);
router.patch('/:id/read', notificationController.markRead);
router.post('/read-all', notificationController.markAllRead);
router.get('/messages/inbox', notificationController.myMessages);

module.exports = router;
