const { Notification, Message, User } = require('../models');
const { asyncHandler } = require('../utils/asyncHandler');
const { ApiError } = require('../utils/ApiError');

const listMine = asyncHandler(async (req, res) => {
  const { page = 1, limit = 30, unread } = req.query;
  const where = { userId: req.user.id };
  if (unread === 'true') where.read = false;
  const skip = (Number(page) - 1) * Number(limit);
  const { rows: items, count: total } = await Notification.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    offset: skip,
    limit: Number(limit),
  });
  res.json({ success: true, items, total });
});

const markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOne({ where: { id: req.params.id, userId: req.user.id } });
  if (!n) throw new ApiError(404, 'Notification not found');
  n.read = true;
  await n.save();
  res.json({ success: true });
});

const markAllRead = asyncHandler(async (req, res) => {
  await Notification.update({ read: true }, { where: { userId: req.user.id, read: false } });
  res.json({ success: true });
});

const myMessages = asyncHandler(async (req, res) => {
  const items = await Message.findAll({
    where: { toId: req.user.id },
    include: [{ model: User, as: 'from', attributes: ['id', 'firstName', 'lastName', 'role'] }],
    order: [['createdAt', 'DESC']],
    limit: 50,
  });
  res.json({ success: true, items });
});

module.exports = { listMine, markRead, markAllRead, myMessages };
