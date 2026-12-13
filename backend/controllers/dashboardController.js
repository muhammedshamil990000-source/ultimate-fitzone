const { Op, fn, col } = require('sequelize');
const { User, Order, Product, Schedule, Attendance, Progress, Notification, WorkoutPlan, ActivityLog } = require('../models');
const { asyncHandler } = require('../utils/asyncHandler');
const { getOwnerGym } = require('./ownerController');

const userDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const [schedules, progress, orders, notifUnread] = await Promise.all([
    Schedule.count({
      where: { userId, startAt: { [Op.gte]: new Date() }, status: 'scheduled' },
    }),
    Progress.findAll({ where: { userId }, order: [['recordedAt', 'DESC']], limit: 1 }),
    Order.count({ where: { userId } }),
    Notification.count({ where: { userId, read: false } }),
  ]);
  const attendanceStreak = await Attendance.count({
    where: {
      userId,
      present: true,
      date: { [Op.gte]: new Date(Date.now() - 30 * 86400000) },
    },
  });
  res.json({
    success: true,
    stats: {
      upcomingSessions: schedules,
      latestProgress: progress[0] || null,
      totalOrders: orders,
      unreadNotifications: notifUnread,
      attendanceLast30Days: attendanceStreak,
    },
  });
});

const trainerDashboard = asyncHandler(async (req, res) => {
  const trainerId = req.user.id;
  const [clients, upcoming, plans] = await Promise.all([
    User.count({ where: { assignedTrainerId: trainerId, role: { [Op.in]: ['member', 'user'] } } }),
    Schedule.count({
      where: { trainerId, startAt: { [Op.gte]: new Date() }, status: 'scheduled' },
    }),
    WorkoutPlan.count({ where: { trainerId, isActive: true } }),
  ]);
  res.json({ success: true, stats: { clients, upcomingSessions: upcoming, activePlans: plans } });
});

const ownerDashboard = asyncHandler(async (req, res) => {
  const gym = await getOwnerGym(req.user.id);
  const since = new Date(Date.now() - 30 * 86400000);
  const revenueRows = await Order.findAll({
    attributes: [[fn('SUM', col('total')), 'total']],
    where: {
      gymId: gym.id,
      status: { [Op.in]: ['paid', 'processing', 'shipped', 'delivered'] },
      createdAt: { [Op.gte]: since },
    },
    raw: true,
  });
  const [orders, members, lowStock] = await Promise.all([
    Order.count({ where: { gymId: gym.id, createdAt: { [Op.gte]: since } } }),
    User.count({ where: { gymId: gym.id, role: { [Op.in]: ['member', 'user'] } } }),
    Product.count({ where: { gymId: gym.id, isActive: true, stock: { [Op.lte]: 5 } } }),
  ]);
  res.json({
    success: true,
    stats: {
      revenue30d: Number(revenueRows[0]?.total || 0),
      orders30d: orders,
      members,
      lowStockProducts: lowStock,
    },
    gym,
  });
});

const adminDashboard = asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - 24 * 3600000);
  const [users, orders, products, logs] = await Promise.all([
    User.count(),
    Order.count(),
    Product.count({ where: { isActive: true } }),
    ActivityLog.count({ where: { createdAt: { [Op.gte]: since } } }),
  ]);
  res.json({ success: true, stats: { users, orders, activeProducts: products, activityLogs24h: logs } });
});

module.exports = { userDashboard, trainerDashboard, ownerDashboard, adminDashboard };
