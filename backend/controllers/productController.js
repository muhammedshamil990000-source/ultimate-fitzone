const { Op } = require('sequelize');
const { Product, sequelize } = require('../models');
const { asyncHandler } = require('../utils/asyncHandler');

/** Public catalog — optional gym filter */
const listPublic = asyncHandler(async (req, res) => {
  const { category, search, gymId, page = 1, limit = 24 } = req.query;
  const where = { isActive: true, stock: { [Op.gt]: 0 } };
  if (gymId) where.gymId = gymId;
  if (category) where.category = category;
  if (search) {
    const s = `%${search.toLowerCase()}%`;
    where[Op.or] = [
      sequelize.where(sequelize.fn('lower', sequelize.col('Product.name')), { [Op.like]: s }),
      sequelize.where(sequelize.fn('lower', sequelize.col('Product.description')), { [Op.like]: s }),
    ];
  }
  const skip = (Number(page) - 1) * Number(limit);
  const { rows: items, count: total } = await Product.findAndCountAll({
    where,
    include: [{ association: 'gym', attributes: ['id', 'name', 'city'] }],
    order: [['createdAt', 'DESC']],
    offset: skip,
    limit: Number(limit),
  });
  res.json({ success: true, items, total, page: Number(page) });
});

const getOne = asyncHandler(async (req, res) => {
  const p = await Product.findOne({
    where: { id: req.params.id, isActive: true },
    include: [{ association: 'gym', attributes: ['id', 'name', 'city'] }],
  });
  if (!p) return res.status(404).json({ success: false, message: 'Product not found' });
  res.json({ success: true, product: p });
});

module.exports = { listPublic, getOne };
