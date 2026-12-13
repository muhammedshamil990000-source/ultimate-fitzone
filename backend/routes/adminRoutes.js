const express = require('express');
const { body } = require('express-validator');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const adminController = require('../controllers/adminController');

const router = express.Router();
router.use(protect, authorize('admin'));

router.get('/users', adminController.listUsers);
router.patch('/users/:id', adminController.updateUserAdmin);
router.post(
  '/owners',
  [
    body('email').isEmail(),
    body('password').isLength({ min: 8 }),
    body('firstName').trim().notEmpty(),
    body('lastName').trim().notEmpty(),
    body('gymName').trim().notEmpty(),
  ],
  adminController.createGymOwner
);
router.get('/gyms', adminController.listGyms);
router.get('/analytics', adminController.analytics);
router.get('/activity', adminController.activityLogs);
router.get('/settings', adminController.getSettings);
router.put('/settings', [body('settings').isObject()], adminController.putSettings);
router.get('/reports/summary', adminController.reportsSummary);
router.get('/finance/summary', adminController.platformFinance);

module.exports = router;
