const { Op } = require('sequelize');
const { validationResult } = require('express-validator');
const { User, WorkoutPlan, Schedule, Progress, Message, DietPlan, TrainerProfile, DIET_CATEGORIES } = require('../models');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/asyncHandler');
const { notifyUser } = require('../services/notificationService');

const assignedUsers = asyncHandler(async (req, res) => {
  const users = await User.findAll({
    where: { assignedTrainerId: req.user.id, role: { [Op.in]: ['member', 'user'] } },
    attributes: ['id', 'firstName', 'lastName', 'email', 'fitnessPlan', 'lastLoginAt'],
  });
  res.json({ success: true, items: users });
});

const createOrUpdateWorkoutPlan = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { userId, title, exercises, dietNotes, durationWeeks, planId } = req.body;
  const client = await User.findByPk(userId);
  if (!client || Number(client.assignedTrainerId) !== Number(req.user.id)) {
    throw new ApiError(403, 'User is not assigned to you');
  }
  if (planId) {
    const plan = await WorkoutPlan.findOne({ where: { id: planId, trainerId: req.user.id } });
    if (!plan) throw new ApiError(404, 'Plan not found');
    plan.title = title || plan.title;
    if (exercises) plan.exercises = exercises;
    if (dietNotes !== undefined) plan.dietNotes = dietNotes;
    if (durationWeeks) plan.durationWeeks = durationWeeks;
    await plan.save();
    await notifyUser(client.id, { title: 'Workout plan updated', body: plan.title, type: 'info' });
    return res.json({ success: true, plan });
  }
  const plan = await WorkoutPlan.create({
    title,
    trainerId: req.user.id,
    userId,
    gymId: client.gymId,
    exercises: exercises || [],
    dietNotes: dietNotes || '',
    durationWeeks: durationWeeks || 4,
  });
  await notifyUser(client.id, { title: 'New workout plan', body: title, type: 'success' });
  res.status(201).json({ success: true, plan });
});

const createSchedule = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { userId, title, startAt, endAt, type, notes, timeSlot } = req.body;
  const client = await User.findByPk(userId);
  if (!client || Number(client.assignedTrainerId) !== Number(req.user.id)) {
    throw new ApiError(403, 'User is not assigned to you');
  }
  const slot =
    timeSlot && ['morning', 'afternoon', 'evening'].includes(timeSlot) ? timeSlot : null;
  const sch = await Schedule.create({
    trainerId: req.user.id,
    userId,
    gymId: client.gymId,
    title: title || 'Session',
    startAt: new Date(startAt),
    endAt: new Date(endAt),
    type: type || 'workout',
    notes: notes || '',
    timeSlot: slot,
  });
  await notifyUser(client.id, {
    title: 'Session scheduled',
    body: `${sch.title} at ${sch.startAt.toISOString()}`,
    type: 'info',
    meta: { scheduleId: sch.id },
  });
  res.status(201).json({ success: true, schedule: sch });
});

const trainerSchedules = asyncHandler(async (req, res) => {
  const month = req.query.month;
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const start = new Date(`${month}-01T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    const items = await Schedule.findAll({
      where: { trainerId: req.user.id, startAt: { [Op.gte]: start, [Op.lt]: end } },
      include: [{ model: User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email'] }],
      order: [['startAt', 'ASC']],
    });
    return res.json({ success: true, month, items });
  }
  const from = req.query.from ? new Date(req.query.from) : new Date();
  const items = await Schedule.findAll({
    where: { trainerId: req.user.id, startAt: { [Op.gte]: from } },
    include: [{ model: User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email'] }],
    order: [['startAt', 'ASC']],
  });
  res.json({ success: true, items });
});

const userProgress = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const client = await User.findByPk(userId);
  if (!client || Number(client.assignedTrainerId) !== Number(req.user.id)) {
    throw new ApiError(403, 'Not your client');
  }
  const items = await Progress.findAll({
    where: { userId },
    order: [['recordedAt', 'DESC']],
    limit: 50,
  });
  res.json({ success: true, items });
});

const sendMessage = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { userId, body } = req.body;
  const client = await User.findByPk(userId);
  if (!client || Number(client.assignedTrainerId) !== Number(req.user.id)) {
    throw new ApiError(403, 'User is not assigned to you');
  }
  const msg = await Message.create({ fromId: req.user.id, toId: userId, body });
  await notifyUser(userId, { title: 'Message from trainer', body: body.slice(0, 120), type: 'message' });
  res.status(201).json({ success: true, message: msg });
});

const clientDetail = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const client = await User.findOne({
    where: { id: userId, assignedTrainerId: req.user.id, role: { [Op.in]: ['member', 'user'] } },
    attributes: [
      'id',
      'firstName',
      'lastName',
      'email',
      'phone',
      'fitnessPlan',
      'preferredWorkoutSlot',
      'membershipPaymentStatus',
      'createdAt',
    ],
  });
  if (!client) throw new ApiError(403, 'Member not assigned to you');
  const [workoutPlans, dietPlans, schedules, progress] = await Promise.all([
    WorkoutPlan.findAll({ where: { userId }, order: [['updatedAt', 'DESC']], limit: 15 }),
    DietPlan.findAll({ where: { userId, isTemplate: false }, order: [['updatedAt', 'DESC']] }),
    Schedule.findAll({
      where: { userId },
      order: [['startAt', 'DESC']],
      limit: 25,
    }),
    Progress.findAll({ where: { userId }, order: [['recordedAt', 'DESC']], limit: 15 }),
  ]);
  res.json({ success: true, member: client, workoutPlans, dietPlans, schedules, progress });
});

const createOrUpdateDietPlan = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { userId, title, description, meals, category, planId } = req.body;
  const client = await User.findByPk(userId);
  if (!client || Number(client.assignedTrainerId) !== Number(req.user.id)) {
    throw new ApiError(403, 'User is not assigned to you');
  }
  const cat = category && DIET_CATEGORIES.includes(category) ? category : 'custom';
  if (planId) {
    const plan = await DietPlan.findOne({ where: { id: planId, trainerId: req.user.id } });
    if (!plan || Number(plan.userId) !== Number(userId)) throw new ApiError(404, 'Diet plan not found');
    if (title) plan.title = title;
    if (description !== undefined) plan.description = description;
    if (meals) plan.meals = meals;
    if (category) plan.category = cat;
    await plan.save();
    await notifyUser(client.id, { title: 'Diet plan updated', body: plan.title, type: 'info' });
    return res.json({ success: true, plan });
  }
  const plan = await DietPlan.create({
    title,
    category: cat,
    trainerId: req.user.id,
    userId,
    gymId: client.gymId,
    description: description || '',
    meals: meals || [],
    isTemplate: false,
  });
  await notifyUser(client.id, { title: 'New diet plan', body: title, type: 'success' });
  res.status(201).json({ success: true, plan });
});

const getProfile = asyncHandler(async (req, res) => {
  const profile = await TrainerProfile.findOne({
    where: { userId: req.user.id },
    include: [{ model: User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'avatar'] }],
  });
  if (!profile) throw new ApiError(404, 'Trainer profile not found');
  res.json({ success: true, profile });
});

const updateProfile = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const profile = await TrainerProfile.findOne({ where: { userId: req.user.id } });
  if (!profile) throw new ApiError(404, 'Trainer profile not found');
  const { bio, specialties, certifications, yearsExperience, contactDetails, availableTimings } = req.body;
  if (bio !== undefined) profile.bio = bio;
  if (specialties !== undefined) profile.specialties = specialties;
  if (certifications !== undefined) profile.certifications = certifications;
  if (yearsExperience != null) profile.yearsExperience = yearsExperience;
  if (contactDetails !== undefined) profile.contactDetails = contactDetails;
  if (availableTimings !== undefined) profile.availableTimings = availableTimings;
  await profile.save();
  res.json({ success: true, profile });
});

const completeSchedule = asyncHandler(async (req, res) => {
  const sch = await Schedule.findOne({ where: { id: req.params.id, trainerId: req.user.id } });
  if (!sch) throw new ApiError(404, 'Schedule not found');
  sch.status = 'completed';
  await sch.save();
  await notifyUser(sch.userId, {
    title: 'Workout completed',
    body: `${sch.title} was marked complete.`,
    type: 'success',
  });
  res.json({ success: true, schedule: sch });
});

module.exports = {
  assignedUsers,
  createOrUpdateWorkoutPlan,
  createSchedule,
  trainerSchedules,
  userProgress,
  sendMessage,
  clientDetail,
  createOrUpdateDietPlan,
  getProfile,
  updateProfile,
  completeSchedule,
};
