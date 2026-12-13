const { Op, fn, col } = require('sequelize');
const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const { User, Gym, Order, ActivityLog, PlatformSettings, sequelize, Payment, GymExpense } = require('../models');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/asyncHandler');
const { logActivity } = require('../services/activityLogService');
const { notifyUser } = require('../services/notificationService');

const listUsers = asyncHandler(async (req, res) => {
  const { role, search, page = 1, limit = 20 } = req.query;
  const where = {};
  if (role) where.role = role;
  if (search) {
    const s = `%${search.toLowerCase()}%`;
    where[Op.or] = [
      sequelize.where(fn('lower', col('User.email')), { [Op.like]: s }),
      sequelize.where(fn('lower', col('User.firstName')), { [Op.like]: s }),
      sequelize.where(fn('lower', col('User.lastName')), { [Op.like]: s }),
    ];
  }
  const skip = (Number(page) - 1) * Number(limit);
  const { rows: items, count: total } = await User.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    offset: skip,
    limit: Number(limit),
  });
  res.json({ success: true, items, total, page: Number(page) });
});

const updateUserAdmin = asyncHandler(async (req, res) => {
  const user = await User.findByPk(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  const { isActive, role, fitnessPlan } = req.body;
  if (role) user.role = role;
  if (typeof isActive === 'boolean') user.isActive = isActive;
  if (fitnessPlan) user.fitnessPlan = fitnessPlan;
  await user.save();
  await logActivity({ actor: req.user.id, action: 'admin.user_update', resource: 'User', resourceId: user.id, details: req.body, req });
  res.json({ success: true, user: user.toJSON() });
});

const createGymOwner = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { email, password, firstName, lastName, gymName, address, city } = req.body;
  if (await User.findOne({ where: { email } })) throw new ApiError(409, 'Email exists');
  const hashed = await bcrypt.hash(password, 12);
  const owner = await User.create({
    email,
    password: hashed,
    firstName,
    lastName,
    role: 'owner',
  });
  const gym = await Gym.create({ name: gymName, ownerId: owner.id, address: address || '', city: city || '' });
  owner.gymId = gym.id;
  await owner.save();
  await notifyUser(owner.id, { title: 'Gym created', body: `Your gym "${gymName}" is ready.`, type: 'success' });
  await logActivity({ actor: req.user.id, action: 'admin.owner_created', resource: 'Gym', resourceId: gym.id, req });
  res.status(201).json({ success: true, user: owner.toJSON(), gym });
});

const listGyms = asyncHandler(async (req, res) => {
  const items = await Gym.findAll({
    include: [{ model: User, as: 'owner', attributes: ['id', 'firstName', 'lastName', 'email'] }],
  });
  res.json({ success: true, items });
});

const analytics = asyncHandler(async (req, res) => {
  const [usersByRole, ordersAgg, revenueRows] = await Promise.all([
    User.findAll({
      attributes: ['role', [fn('COUNT', col('User.id')), 'count']],
      group: ['role'],
      raw: true,
    }),
    Order.findAll({
      attributes: ['status', [fn('COUNT', col('Order.id')), 'count']],
      group: ['status'],
      raw: true,
    }),
    Order.findAll({
      attributes: [[fn('SUM', col('total')), 'total']],
      where: { status: { [Op.in]: ['paid', 'processing', 'shipped', 'delivered'] } },
      raw: true,
    }),
  ]);
  res.json({
    success: true,
    usersByRole: usersByRole.map((r) => ({ id: r.role, count: Number(r.count) })),
    ordersByStatus: ordersAgg.map((r) => ({ id: r.status, count: Number(r.count) })),
    revenueTotal: Number(revenueRows[0]?.total || 0),
  });
});

const activityLogs = asyncHandler(async (req, res) => {
  const { page = 1, limit = 50 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const { rows: items, count: total } = await ActivityLog.findAndCountAll({
    order: [['createdAt', 'DESC']],
    offset: skip,
    limit: Number(limit),
    include: [{ model: User, as: 'actor', attributes: ['id', 'firstName', 'lastName', 'email', 'role'], required: false }],
  });
  res.json({ success: true, items, total });
});

const getSettings = asyncHandler(async (req, res) => {
  const keys = ['maintenanceMode', 'platformName', 'supportEmail'];
  const docs = await PlatformSettings.findAll({ where: { key: { [Op.in]: keys } } });
  const map = Object.fromEntries(docs.map((d) => [d.key, d.value]));
  res.json({ success: true, settings: map });
});

const putSettings = asyncHandler(async (req, res) => {
  const { settings } = req.body;
  if (!settings || typeof settings !== 'object') throw new ApiError(400, 'settings object required');
  for (const [key, value] of Object.entries(settings)) {
    await PlatformSettings.upsert({ key, value, updatedById: req.user.id });
  }
  await logActivity({ actor: req.user.id, action: 'admin.settings_update', resource: 'PlatformSettings', req, details: settings });
  res.json({ success: true });
});

const reportsSummary = asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const newUsers = await User.count({ where: { createdAt: { [Op.gte]: since } } });
  const newOrders = await Order.count({ where: { createdAt: { [Op.gte]: since } } });
  res.json({ success: true, periodDays: 30, newUsers, newOrders });
});

const platformFinance = asyncHandler(async (req, res) => {
  const since = req.query.since ? new Date(req.query.since) : new Date(Date.now() - 365 * 86400000);
  const [membershipRows, storeRows, expenseRows] = await Promise.all([
    Payment.findAll({
      attributes: [[fn('SUM', col('amount')), 'total']],
      where: { purpose: 'membership', status: 'completed', createdAt: { [Op.gte]: since } },
      raw: true,
    }),
    Order.findAll({
      attributes: [[fn('SUM', col('total')), 'total']],
      where: {
        status: { [Op.in]: ['paid', 'processing', 'shipped', 'delivered'] },
        createdAt: { [Op.gte]: since },
      },
      raw: true,
    }),
    GymExpense.findAll({
      attributes: [[fn('SUM', col('amount')), 'total']],
      where: { createdAt: { [Op.gte]: since } },
      raw: true,
    }),
  ]);
  const membershipRevenue = Number(membershipRows[0]?.total || 0);
  const storeRevenue = Number(storeRows[0]?.total || 0);
  const totalExpenses = Number(expenseRows[0]?.total || 0);
  const totalIncome = membershipRevenue + storeRevenue;
  res.json({
    success: true,
    since: since.toISOString(),
    membershipRevenue,
    storeRevenue,
    totalIncome,
    totalExpenses,
    netPnL: totalIncome - totalExpenses,
  });
});

module.exports = {
  listUsers,
  updateUserAdmin,
  createGymOwner,
  listGyms,
  analytics,
  activityLogs,
  getSettings,
  putSettings,
  reportsSummary,
  platformFinance,
};
