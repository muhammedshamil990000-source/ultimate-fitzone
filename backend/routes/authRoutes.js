const express = require('express');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { registerRules, loginRules, forgotRules, resetRules } = require('./validators/authValidators');

const router = express.Router();

router.post('/register', registerRules, authController.register);
router.post('/login', loginRules, authController.login);
router.post('/forgot-password', forgotRules, authController.forgotPassword);
router.post('/reset-password', resetRules, authController.resetPassword);
router.get('/verify-email', authController.verifyEmail);
router.get('/me', protect, authController.getMe);

module.exports = router;
