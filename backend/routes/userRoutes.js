const express = require('express');
const { body } = require('express-validator');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const userController = require('../controllers/userController');
const { upload } = require('../middleware/upload');
const uploadController = require('../controllers/uploadController');

const router = express.Router();
router.use(protect, authorize('member', 'user'));

router.patch('/profile', [body('firstName').optional().trim(), body('lastName').optional().trim()], userController.updateProfile);
router.post('/avatar', upload.single('file'), uploadController.uploadAvatar);
router.post('/fitness-plan', [body('fitnessPlan').isIn(['none', 'silver', 'gold', 'premium'])], userController.setFitnessPlan);
router.post('/trainer', [body('trainerId').isInt()], userController.chooseTrainer);
router.get('/progress', userController.listProgress);
router.post('/progress', [body('weightKg').optional().isFloat(), body('heightCm').optional().isFloat()], userController.addProgress);
router.get('/attendance', userController.listAttendance);
router.post('/attendance/check-in', userController.checkInAttendance);
router.get('/schedules', userController.mySchedules);
router.post('/preferences/workout-slot', userController.setPreferredWorkoutSlot);
router.get('/diet-plans', userController.listDietPlans);
router.get('/calendar-notes', userController.listCalendarNotes);
router.put('/calendar-notes/:date', userController.putCalendarNote);
router.get('/workout-plans', userController.myWorkoutPlans);
router.post('/messages', [body('body').trim().isLength({ min: 1, max: 5000 })], userController.sendMessageToTrainer);

module.exports = router;
