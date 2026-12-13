const express = require('express');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();
router.use(protect);

router.get('/user', authorize('member', 'user'), dashboardController.userDashboard);
router.get('/trainer', authorize('trainer'), dashboardController.trainerDashboard);
router.get('/owner', authorize('owner'), dashboardController.ownerDashboard);
router.get('/admin', authorize('admin'), dashboardController.adminDashboard);

module.exports = router;
