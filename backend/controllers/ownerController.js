const { Op, fn, col } = require('sequelize');
const { validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const { User, Gym, TrainerProfile, Product, Order, sequelize, Payment, GymExpense } = require('../models');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/asyncHandler');
const { notifyUser } = require('../services/notificationService');
const { logActivity } = require('../services/activityLogService');

async function getOwnerGym(ownerId) {
  const gym = await Gym.findOne({ where: { ownerId } });
  if (!gym) throw new ApiError(404, 'Gym not found for this owner');
  return gym;
}

const updateGym = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const gym = await getOwnerGym(req.user.id);
  const { name, address, city, description, subscriptionTiers } = req.body;
  if (name) gym.name = name;
  if (address !== undefined) gym.address = address;
  if (city !== undefined) gym.city = city;
  if (description !== undefined) gym.description = description;
  if (subscriptionTiers) {
    gym.subscriptionTiers = subscriptionTiers;
  }
  await gym.save();
  res.json({ success: true, gym });
});

const listTrainers = asyncHandler(async (req, res) => {
  const gym = await getOwnerGym(req.user.id);
  const profiles = await TrainerProfile.findAll({
    where: { gymId: gym.id },
    include: [{ model: User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email', 'isActive'] }],
  });
  res.json({ success: true, items: profiles });
});

const addTrainer = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const gym = await getOwnerGym(req.user.id);
  const { email, password, firstName, lastName, phone, bio, specialties } = req.body;
  if (await User.findOne({ where: { email } })) throw new ApiError(409, 'Email already exists');
  const hashed = await bcrypt.hash(password, 12);
  const trainerUser = await User.create({
    email,
    password: hashed,
    firstName,
    lastName,
    phone: phone || '',
    role: 'trainer',
    gymId: gym.id,
  });
  await TrainerProfile.create({
    userId: trainerUser.id,
    gymId: gym.id,
    bio: bio || '',
    specialties: specialties || [],
  });
  await logActivity({ actor: req.user.id, action: 'owner.trainer_created', resource: 'User', resourceId: trainerUser.id, req });
  await notifyUser(trainerUser.id, { title: 'Welcome trainer', body: `You were added to ${gym.name}.`, type: 'success' });
  res.status(201).json({ success: true, user: trainerUser.toJSON() });
});

const listProducts = asyncHandler(async (req, res) => {
  const gym = await getOwnerGym(req.user.id);
  const { category, search, page = 1, limit = 20 } = req.query;
  const where = { gymId: gym.id, isActive: true };
  if (category) where.category = category;
  if (search) {
    const s = `%${search.toLowerCase()}%`;
    where[Op.or] = [
      sequelize.where(fn('lower', col('Product.name')), { [Op.like]: s }),
      sequelize.where(fn('lower', col('Product.description')), { [Op.like]: s }),
    ];
  }
  const skip = (Number(page) - 1) * Number(limit);
  const { rows: items, count: total } = await Product.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    offset: skip,
    limit: Number(limit),
  });
  res.json({ success: true, items, total, page: Number(page) });
});

const upsertProduct = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const gym = await getOwnerGym(req.user.id);
  const { productId, name, description, category, price, stock, image, isActive } = req.body;
  if (!productId && (!name || !category || price == null || stock == null)) {
    throw new ApiError(400, 'Creating a product requires name, category, price, and stock');
  }
  if (productId) {
    const p = await Product.findOne({ where: { id: productId, gymId: gym.id } });
    if (!p) throw new ApiError(404, 'Product not found');
    if (name !== undefined) p.name = name;
    if (description !== undefined) p.description = description;
    if (category !== undefined) p.category = category;
    if (price !== undefined) p.price = price;
    if (stock !== undefined) p.stock = stock;
    if (image !== undefined) p.image = image;
    if (isActive !== undefined) p.isActive = isActive;
    await p.save();
    return res.json({ success: true, product: p });
  }
  const p = await Product.create({
    name,
    description,
    category,
    price,
    stock,
    image: image || '',
    gymId: gym.id,
    createdById: req.user.id,
  });
  res.status(201).json({ success: true, product: p });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const gym = await getOwnerGym(req.user.id);
  const p = await Product.findOne({ where: { id: req.params.id, gymId: gym.id } });
  if (!p) throw new ApiError(404, 'Product not found');
  p.isActive = false;
  await p.save();
  res.json({ success: true });
});

const ownerOrders = asyncHandler(async (req, res) => {
  const gym = await getOwnerGym(req.user.id);
  const { status, page = 1, limit = 20 } = req.query;
  const where = { gymId: gym.id };
  if (status) where.status = status;
  const skip = (Number(page) - 1) * Number(limit);
  const { rows: items, count: total } = await Order.findAndCountAll({
    where,
    include: [{ model: User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email'] }],
    order: [['createdAt', 'DESC']],
    offset: skip,
    limit: Number(limit),
  });
  res.json({ success: true, items, total });
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const gym = await getOwnerGym(req.user.id);
  const order = await Order.findOne({ where: { id: req.params.id, gymId: gym.id } });
  if (!order) throw new ApiError(404, 'Order not found');
  order.status = req.body.status;
  await order.save();
  await notifyUser(order.userId, { title: 'Order update', body: `Order status: ${order.status}`, type: 'info' });
  res.json({ success: true, order });
});

const memberships = asyncHandler(async (req, res) => {
  const gym = await getOwnerGym(req.user.id);
  const users = await User.findAll({
    where: { gymId: gym.id, role: { [Op.in]: ['member', 'user'] } },
    attributes: [
      'id',
      'firstName',
      'lastName',
      'email',
      'fitnessPlan',
      'membershipPaymentStatus',
      'assignedTrainerId',
      'createdAt',
    ],
  });
  res.json({ success: true, items: users });
});

const updateMember = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const gym = await getOwnerGym(req.user.id);
  const member = await User.findOne({ where: { id: req.params.id, gymId: gym.id, role: { [Op.in]: ['member', 'user'] } } });
  if (!member) throw new ApiError(404, 'Member not found');
  const { assignedTrainerId, isActive, fitnessPlan, membershipPaymentStatus } = req.body;
  if (assignedTrainerId != null) {
    const tr = await User.findOne({ where: { id: assignedTrainerId, gymId: gym.id, role: 'trainer' } });
    if (!tr) throw new ApiError(400, 'Trainer not in your gym');
    member.assignedTrainerId = assignedTrainerId;
  }
  if (typeof isActive === 'boolean') member.isActive = isActive;
  if (fitnessPlan) member.fitnessPlan = fitnessPlan;
  if (membershipPaymentStatus) member.membershipPaymentStatus = membershipPaymentStatus;
  await member.save();
  await logActivity({ actor: req.user.id, action: 'owner.member_update', resource: 'User', resourceId: member.id, req });
  res.json({ success: true, user: member.toJSON() });
});

const updateTrainerStaff = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const gym = await getOwnerGym(req.user.id);
  const trainer = await User.findOne({ where: { id: req.params.id, gymId: gym.id, role: 'trainer' } });
  if (!trainer) throw new ApiError(404, 'Trainer not found');
  const { isActive } = req.body;
  if (typeof isActive === 'boolean') trainer.isActive = isActive;
  await trainer.save();
  await logActivity({ actor: req.user.id, action: 'owner.trainer_update', resource: 'User', resourceId: trainer.id, req });
  res.json({ success: true, user: trainer.toJSON() });
});

const listExpenses = asyncHandler(async (req, res) => {
  const gym = await getOwnerGym(req.user.id);
  const items = await GymExpense.findAll({
    where: { gymId: gym.id },
    order: [['createdAt', 'DESC']],
    limit: 200,
    include: [{ model: User, as: 'recordedBy', attributes: ['id', 'firstName', 'lastName'], required: false }],
  });
  res.json({ success: true, items });
});

const addExpense = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const gym = await getOwnerGym(req.user.id);
  const { amount, category, description } = req.body;
  const row = await GymExpense.create({
    gymId: gym.id,
    recordedById: req.user.id,
    amount: Number(amount),
    category: category || 'general',
    description: description || '',
  });
  await logActivity({ actor: req.user.id, action: 'owner.expense_created', resource: 'GymExpense', resourceId: row.id, req });
  res.status(201).json({ success: true, expense: row });
});

const financeSummary = asyncHandler(async (req, res) => {
  const gym = await getOwnerGym(req.user.id);
  const since = req.query.since ? new Date(req.query.since) : new Date(Date.now() - 365 * 86400000);

  const [membershipRows, storeRows, expenseRows] = await Promise.all([
    Payment.findAll({
      attributes: [[fn('SUM', col('amount')), 'total']],
      where: {
        gymId: gym.id,
        purpose: 'membership',
        status: 'completed',
        createdAt: { [Op.gte]: since },
      },
      raw: true,
    }),
    Order.findAll({
      attributes: [[fn('SUM', col('total')), 'total']],
      where: {
        gymId: gym.id,
        status: { [Op.in]: ['paid', 'processing', 'shipped', 'delivered'] },
        createdAt: { [Op.gte]: since },
      },
      raw: true,
    }),
    GymExpense.findAll({
      attributes: [[fn('SUM', col('amount')), 'total']],
      where: { gymId: gym.id, createdAt: { [Op.gte]: since } },
      raw: true,
    }),
  ]);

  const membershipRevenue = Number(membershipRows[0]?.total || 0);
  const storeRevenue = Number(storeRows[0]?.total || 0);
  const totalExpenses = Number(expenseRows[0]?.total || 0);
  const totalIncome = membershipRevenue + storeRevenue;
  const netPnL = totalIncome - totalExpenses;

  res.json({
    success: true,
    since: since.toISOString(),
    membershipRevenue,
    storeRevenue,
    totalIncome,
    totalExpenses,
    netPnL,
  });
});

const listGymPayments = asyncHandler(async (req, res) => {
  const gym = await getOwnerGym(req.user.id);
  const items = await Payment.findAll({
    where: { gymId: gym.id },
    order: [['createdAt', 'DESC']],
    limit: 200,
    include: [{ model: User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email'] }],
  });
  res.json({ success: true, items });
});

module.exports = {
  updateGym,
  listTrainers,
  addTrainer,
  listProducts,
  upsertProduct,
  deleteProduct,
  ownerOrders,
  updateOrderStatus,
  memberships,
  updateMember,
  updateTrainerStaff,
  listExpenses,
  addExpense,
  financeSummary,
  listGymPayments,
  getOwnerGym,
};
