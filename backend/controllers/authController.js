const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const { User, Gym, TrainerProfile } = require('../models');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/asyncHandler');
const { signToken } = require('../middleware/auth');
const { randomToken, hashToken } = require('../utils/tokens');
const { sendMail } = require('../services/emailService');
const { logActivity } = require('../services/activityLogService');
const { notifyUser } = require('../services/notificationService');

const register = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ApiError(400, 'Validation failed', errors.array());
  }
  const { email, password, firstName, lastName, phone } = req.body;
  const exists = await User.findOne({ where: { email } });
  if (exists) throw new ApiError(409, 'Email already registered');

  const hashed = await bcrypt.hash(password, 12);
  const verifyToken = randomToken(24);
  const user = await User.create({
    email,
    password: hashed,
    firstName,
    lastName,
    phone: phone || '',
    role: 'member',
    emailVerified: false,
    emailVerificationToken: hashToken(verifyToken),
  });

  const base = process.env.FRONTEND_URL || process.env.CLIENT_URL || '';
  const verifyUrl = `${base}/verify-email.html?token=${verifyToken}&email=${encodeURIComponent(email)}`;
  await sendMail({
    to: email,
    subject: 'Verify your Ultimate Fit Zone account',
    html: `<p>Hi ${firstName},</p><p>Please verify your email: <a href="${verifyUrl}">Verify email</a></p>`,
    text: `Verify: ${verifyUrl}`,
  });

  await logActivity({ actor: user.id, action: 'user.register', resource: 'User', resourceId: user.id, req });

  const token = signToken(user.id);
  res.status(201).json({
    success: true,
    token,
    user: user.toJSON(),
    message: 'Registration successful. Check your email for verification.',
  });
});

const login = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ApiError(400, 'Validation failed', errors.array());
  }
  const { email, password } = req.body;
  const user = await User.unscoped().findOne({ where: { email } });
  if (!user) throw new ApiError(401, 'Invalid credentials');
  const match = await bcrypt.compare(password, user.password);
  if (!match) throw new ApiError(401, 'Invalid credentials');
  user.lastLoginAt = new Date();
  await user.save();
  await logActivity({ actor: user.id, action: 'user.login', resource: 'User', resourceId: user.id, req });
  const token = signToken(user.id);
  res.json({ success: true, token, user: user.toJSON() });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await User.findByPk(req.user.id, {
    include: [
      { model: User, as: 'assignedTrainer', attributes: ['id', 'firstName', 'lastName', 'email'], required: false },
      { model: Gym, as: 'gym', required: false },
    ],
  });
  let gym = null;
  let trainerProfile = null;
  if (user.gym) {
    gym = user.gym.get ? user.gym.get({ plain: true }) : user.gym;
  }
  if (user.role === 'trainer') {
    const tp = await TrainerProfile.findOne({
      where: { userId: user.id },
      include: [{ model: Gym, as: 'gym', required: false }],
    });
    if (tp) {
      trainerProfile = tp.get({ plain: true });
    }
  }
  res.json({ success: true, user: user.toJSON(), gym, trainerProfile });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { email } = req.body;
  const user = await User.unscoped().findOne({ where: { email } });
  const generic = { success: true, message: 'If an account exists, reset instructions were sent.' };
  if (!user) return res.json(generic);

  const raw = randomToken(32);
  user.passwordResetToken = hashToken(raw);
  user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();

  const base = process.env.FRONTEND_URL || process.env.CLIENT_URL || '';
  const url = `${base}/reset-password.html?token=${raw}&email=${encodeURIComponent(email)}`;
  await sendMail({
    to: email,
    subject: 'Reset your Ultimate Fit Zone password',
    html: `<p>Reset link (valid 1 hour): <a href="${url}">${url}</a></p>`,
    text: url,
  });
  res.json(generic);
});

const resetPassword = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { token, email, password } = req.body;
  const user = await User.unscoped().findOne({ where: { email } });
  if (!user || !user.passwordResetToken || !user.passwordResetExpires) {
    throw new ApiError(400, 'Invalid or expired reset request');
  }
  if (user.passwordResetExpires < new Date()) throw new ApiError(400, 'Reset token expired');
  if (user.passwordResetToken !== hashToken(token)) throw new ApiError(400, 'Invalid reset token');

  user.password = await bcrypt.hash(password, 12);
  user.passwordResetToken = null;
  user.passwordResetExpires = null;
  await user.save();
  await logActivity({ actor: user.id, action: 'user.password_reset', resource: 'User', resourceId: user.id, req });
  await notifyUser(user.id, { title: 'Password updated', body: 'Your password was changed successfully.', type: 'success' });
  res.json({ success: true, message: 'Password has been reset. You can log in now.' });
});

const verifyEmail = asyncHandler(async (req, res) => {
  const { token, email } = req.query;
  if (!token || !email) throw new ApiError(400, 'Missing token or email');
  const user = await User.unscoped().findOne({ where: { email } });
  if (!user || !user.emailVerificationToken) throw new ApiError(400, 'Invalid verification');
  if (user.emailVerificationToken !== hashToken(token)) throw new ApiError(400, 'Invalid verification token');
  user.emailVerified = true;
  user.emailVerificationToken = null;
  await user.save();
  res.json({ success: true, message: 'Email verified successfully.' });
});

module.exports = { register, login, getMe, forgotPassword, resetPassword, verifyEmail };
