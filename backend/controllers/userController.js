const { Op } = require('sequelize');
const { validationResult } = require('express-validator');
const {
  User,
  Progress,
  Attendance,
  Schedule,
  WorkoutPlan,
  Message,
  DietPlan,
  WorkoutCalendarNote,
  WORKOUT_TIME_SLOTS,
} = require('../models');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/asyncHandler');
const { notifyUser } = require('../services/notificationService');

function calcBmi(weightKg, heightCm) {
  if (!weightKg || !heightCm) return null;
  const h = heightCm / 100;
  if (h <= 0) return null;
  const bmi = weightKg / (h * h);
  return Math.round(bmi * 10) / 10;
}

const updateProfile = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { firstName, lastName, phone, avatar } = req.body;
  const user = await User.findByPk(req.user.id);
  if (firstName) user.firstName = firstName;
  if (lastName) user.lastName = lastName;
  if (phone !== undefined) user.phone = phone;
  if (avatar !== undefined) user.avatar = avatar;
  await user.save();
  res.json({ success: true, user: user.toJSON() });
});

const setFitnessPlan = asyncHandler(async (req, res) => {
  const { fitnessPlan } = req.body;
  const allowed = ['none', 'silver', 'gold', 'premium'];
  if (!allowed.includes(fitnessPlan)) throw new ApiError(400, 'Invalid fitness plan');
  const user = await User.findByPk(req.user.id);
  user.fitnessPlan = fitnessPlan;
  await user.save();
  await notifyUser(user.id, {
    title: 'Plan updated',
    body: `Your fitness plan is now ${fitnessPlan}.`,
    type: 'success',
  });
  res.json({ success: true, user: user.toJSON() });
});

const chooseTrainer = asyncHandler(async (req, res) => {
  const { trainerId } = req.body;
  const trainer = await User.findByPk(trainerId);
  if (!trainer || trainer.role !== 'trainer') throw new ApiError(404, 'Trainer not found');
  const user = await User.findByPk(req.user.id);
  user.assignedTrainerId = trainer.id;
  if (trainer.gymId) user.gymId = trainer.gymId;
  await user.save();
  await notifyUser(trainer.id, {
    title: 'New client',
    body: `${user.firstName} ${user.lastName} selected you as trainer.`,
    type: 'info',
  });
  res.json({ success: true, user: user.toJSON() });
});

const listProgress = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const { rows: items, count: total } = await Progress.findAndCountAll({
    where: { userId: req.user.id },
    order: [['recordedAt', 'DESC']],
    offset: skip,
    limit: Number(limit),
  });
  res.json({ success: true, items, total, page: Number(page), pages: Math.ceil(total / limit) });
});

const addProgress = asyncHandler(async (req, res) => {
  const { weightKg, heightCm, bodyFatPercent, notes } = req.body;
  const bmi = calcBmi(Number(weightKg), Number(heightCm));
  const doc = await Progress.create({
    userId: req.user.id,
    weightKg,
    heightCm,
    bmi,
    bodyFatPercent,
    notes,
  });
  res.status(201).json({ success: true, progress: doc });
});

const listAttendance = asyncHandler(async (req, res) => {
  const items = await Attendance.findAll({
    where: { userId: req.user.id },
    order: [['date', 'DESC']],
    limit: 90,
  });
  res.json({ success: true, items });
});

const checkInAttendance = asyncHandler(async (req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const existing = await Attendance.findOne({
    where: { userId: req.user.id, date: { [Op.gte]: today } },
  });
  if (existing) throw new ApiError(400, 'Already checked in today');
  const doc = await Attendance.create({ userId: req.user.id, date: new Date(), present: true });
  res.status(201).json({ success: true, attendance: doc });
});

const mySchedules = asyncHandler(async (req, res) => {
  const month = req.query.month;
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const start = new Date(`${month}-01T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    const items = await Schedule.findAll({
      where: { userId: req.user.id, startAt: { [Op.gte]: start, [Op.lt]: end } },
      include: [{ model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName', 'email'] }],
      order: [['startAt', 'ASC']],
    });
    return res.json({ success: true, month, items });
  }
  const from = req.query.from ? new Date(req.query.from) : new Date();
  const items = await Schedule.findAll({
    where: { userId: req.user.id, startAt: { [Op.gte]: from } },
    include: [{ model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName', 'email'] }],
    order: [['startAt', 'ASC']],
  });
  res.json({ success: true, items });
});

const setPreferredWorkoutSlot = asyncHandler(async (req, res) => {
  if (!('slot' in req.body)) throw new ApiError(400, 'slot is required (use null to clear)');
  const { slot } = req.body;
  if (slot != null && slot !== '' && !WORKOUT_TIME_SLOTS.includes(slot)) {
    throw new ApiError(400, 'Invalid time slot');
  }
  const user = await User.findByPk(req.user.id);
  user.preferredWorkoutSlot = slot && WORKOUT_TIME_SLOTS.includes(slot) ? slot : null;
  await user.save();
  res.json({ success: true, user: user.toJSON() });
});

const listDietPlans = asyncHandler(async (req, res) => {
  const templates = await DietPlan.findAll({
    where: { isTemplate: true, isActive: true },
    order: [['category', 'ASC']],
  });
  const assigned = await DietPlan.findAll({
    where: { userId: req.user.id, isActive: true, isTemplate: false },
    include: [{ model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName'] }],
    order: [['updatedAt', 'DESC']],
  });
  res.json({ success: true, templates, assigned });
});

const myWorkoutPlans = asyncHandler(async (req, res) => {
  const items = await WorkoutPlan.findAll({
    where: { userId: req.user.id, isActive: true },
    include: [{ model: User, as: 'trainer', attributes: ['id', 'firstName', 'lastName'] }],
    order: [['updatedAt', 'DESC']],
  });
  res.json({ success: true, items });
});

const sendMessageToTrainer = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { body } = req.body;
  const user = await User.findByPk(req.user.id);
  if (!user.assignedTrainerId) throw new ApiError(400, 'No trainer assigned');
  const msg = await Message.create({ fromId: req.user.id, toId: user.assignedTrainerId, body });
  await notifyUser(user.assignedTrainerId, {
    title: 'Message from client',
    body: body.slice(0, 120),
    type: 'message',
  });
  res.status(201).json({ success: true, message: msg });
});

const listCalendarNotes = asyncHandler(async (req, res) => {
  const month = req.query.month;
  if (!month || !/^\d{4}-\d{2}$/.test(month)) throw new ApiError(400, 'month=YYYY-MM required');
  const [yStr, mStr] = month.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(y, m, 0).getDate();
  const pad = (n) => String(n).padStart(2, '0');
  const d0 = `${yStr}-${mStr}-01`;
  const d1 = `${yStr}-${mStr}-${pad(lastDay)}`;
  const items = await WorkoutCalendarNote.findAll({
    where: { userId: req.user.id, date: { [Op.between]: [d0, d1] } },
    order: [['date', 'ASC']],
    attributes: ['id', 'date', 'note', 'updatedAt'],
  });
  res.json({ success: true, items });
});

const putCalendarNote = asyncHandler(async (req, res) => {
  const date = req.params.date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ApiError(400, 'Invalid date; use YYYY-MM-DD');
  if (typeof req.body.note !== 'string') throw new ApiError(400, 'note must be a string');
  const text = req.body.note.slice(0, 5000);
  const existing = await WorkoutCalendarNote.findOne({ where: { userId: req.user.id, date } });
  if (!text.trim()) {
    if (existing) await existing.destroy();
    return res.json({ success: true, cleared: true, date });
  }
  if (existing) {
    existing.note = text;
    await existing.save();
    return res.json({ success: true, item: existing });
  }
  const row = await WorkoutCalendarNote.create({ userId: req.user.id, date, note: text });
  res.status(201).json({ success: true, item: row });
});

module.exports = {
  updateProfile,
  setFitnessPlan,
  chooseTrainer,
  listProgress,
  addProgress,
  listAttendance,
  checkInAttendance,
  mySchedules,
  setPreferredWorkoutSlot,
  listDietPlans,
  myWorkoutPlans,
  sendMessageToTrainer,
  listCalendarNotes,
  putCalendarNote,
  calcBmi,
};
