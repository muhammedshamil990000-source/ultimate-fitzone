const { body } = require('express-validator');

const registerRules = [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }).withMessage('Password min 8 characters'),
  body('firstName').trim().notEmpty(),
  body('lastName').trim().notEmpty(),
];

const loginRules = [body('email').isEmail().normalizeEmail(), body('password').notEmpty()];

const forgotRules = [body('email').isEmail().normalizeEmail()];

const resetRules = [
  body('email').isEmail().normalizeEmail(),
  body('token').notEmpty(),
  body('password').isLength({ min: 8 }),
];

module.exports = { registerRules, loginRules, forgotRules, resetRules };
