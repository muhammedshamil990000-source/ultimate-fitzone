const express = require('express');
const { body } = require('express-validator');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const trainerController = require('../controllers/trainerController');
const { upload } = require('../middleware/upload');
const uploadController = require('../controllers/uploadController');

const router = express.Router();
router.use(protect, authorize('trainer'));

router.get('/profile', trainerController.getProfile);
router.patch(
  '/profile',
  [
    body('bio').optional().trim(),
    body('yearsExperience').optional().isInt({ min: 0, max: 80 }),
    body('specialties').optional().isArray(),
    body('certifications').optional().isArray(),
    body('contactDetails').optional().isObject(),
    body('availableTimings').optional().isArray(),
  ],
  trainerController.updateProfile
);
router.post('/profile-photo', upload.single('file'), uploadController.uploadTrainerPhoto);

router.get('/clients', trainerController.assignedUsers);
router.get('/clients/:userId/progress', trainerController.userProgress);
router.get('/clients/:userId', trainerController.clientDetail);

router.post('/workout-plans', [body('userId').isInt(), body('title').trim().notEmpty()], trainerController.createOrUpdateWorkoutPlan);
router.put(
  '/workout-plans',
  [body('planId').isInt(), body('userId').isInt(), body('title').optional().trim(), body('exercises').optional().isArray()],
  trainerController.createOrUpdateWorkoutPlan
);

router.post(
  '/diet-plans',
  [body('userId').isInt(), body('title').trim().notEmpty(), body('category').optional().trim()],
  trainerController.createOrUpdateDietPlan
);
router.put(
  '/diet-plans',
  [
    body('planId').isInt(),
    body('userId').isInt(),
    body('title').optional().trim(),
    body('meals').optional().isArray(),
    body('description').optional().trim(),
    body('category').optional().trim(),
  ],
  trainerController.createOrUpdateDietPlan
);

router.post(
  '/schedules',
  [
    body('userId').isInt(),
    body('startAt').isISO8601(),
    body('endAt').isISO8601(),
    body('timeSlot').optional().isIn(['morning', 'afternoon', 'evening']),
  ],
  trainerController.createSchedule
);
router.get('/schedules', trainerController.trainerSchedules);
router.patch('/schedules/:id/complete', trainerController.completeSchedule);

router.post('/messages', [body('userId').isInt(), body('body').trim().isLength({ min: 1, max: 5000 })], trainerController.sendMessage);

module.exports = router;
