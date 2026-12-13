const { validationResult } = require('express-validator');
const { sequelize, Product, Order } = require('../models');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/asyncHandler');
const { notifyUser } = require('../services/notificationService');
const { formatINR } = require('../utils/currency');

const createOrder = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { items, shippingAddress, paymentReference } = req.body;
  if (!Array.isArray(items) || !items.length) throw new ApiError(400, 'Cart is empty');

  const result = await sequelize.transaction(async (t) => {
    let gymId = null;
    const lineItems = [];
    let subtotal = 0;

    for (const line of items) {
      const product = await Product.findByPk(line.productId, { transaction: t });
      if (!product || !product.isActive) throw new ApiError(400, `Invalid product: ${line.productId}`);
      if (product.stock < line.quantity) throw new ApiError(400, `Insufficient stock for ${product.name}`);
      if (!gymId) gymId = product.gymId;
      if (product.gymId !== gymId) throw new ApiError(400, 'All items must be from the same gym checkout');

      const unitPrice = product.price;
      subtotal += unitPrice * line.quantity;
      lineItems.push({
        product: product.id,
        name: product.name,
        quantity: line.quantity,
        unitPrice,
      });
      product.stock -= line.quantity;
      await product.save({ transaction: t });
    }

    const tax = 0;
    const total = subtotal + tax;
    const order = await Order.create(
      {
        userId: req.user.id,
        gymId,
        items: lineItems,
        subtotal,
        tax,
        total,
        status: paymentReference ? 'paid' : 'pending',
        paymentReference: paymentReference || '',
        shippingAddress: shippingAddress || '',
      },
      { transaction: t }
    );

    return order;
  });

  const doc = result;
  await notifyUser(req.user.id, {
    title: 'Order placed',
    body: `Order #${doc.id} total ${formatINR(doc.total)}`,
    type: 'success',
    meta: { orderId: doc.id },
  });
  res.status(201).json({ success: true, order: doc });
});

const myOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);
  const { rows: items, count: total } = await Order.findAndCountAll({
    where: { userId: req.user.id },
    order: [['createdAt', 'DESC']],
    offset: skip,
    limit: Number(limit),
  });
  res.json({ success: true, items, total });
});

const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ where: { id: req.params.id, userId: req.user.id } });
  if (!order) throw new ApiError(404, 'Order not found');
  res.json({ success: true, order });
});

/** Simulate payment capture — structure for Stripe/PayPal integration */
const mockPay = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ where: { id: req.params.id, userId: req.user.id } });
  if (!order) throw new ApiError(404, 'Order not found');
  if (order.status !== 'pending') throw new ApiError(400, 'Order not payable');
  order.status = 'paid';
  order.paymentProvider = 'mock_gateway';
  order.paymentReference = `MOCK-${Date.now()}`;
  await order.save();
  await notifyUser(req.user.id, { title: 'Payment received', body: `Order ${order.id} is paid.`, type: 'success' });
  res.json({ success: true, order, message: 'Replace mockPay with real provider webhook in production.' });
});

module.exports = { createOrder, myOrders, getOrder, mockPay };
