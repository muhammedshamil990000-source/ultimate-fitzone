const { validationResult } = require('express-validator');
const { Payment, User, Gym, PAYMENT_METHODS, FITNESS_PLANS } = require('../models');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/asyncHandler');
const { notifyUser } = require('../services/notificationService');

const DEFAULT_MEMBERSHIP_PRICES = {
  silver: 2499,
  gold: 4999,
  premium: 8299,
};

function tierPrice(gym, tier) {
  if (!tier) return null;
  if (gym?.subscriptionTiers) {
    const t = gym.subscriptionTiers[tier];
    if (t && typeof t.price === 'number') return t.price;
  }
  return DEFAULT_MEMBERSHIP_PRICES[tier] ?? null;
}

const createMembershipPayment = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) throw new ApiError(400, 'Validation failed', errors.array());
  const { method, membershipTier, amount, reference } = req.body;
  if (!PAYMENT_METHODS.includes(method)) throw new ApiError(400, 'Invalid payment method');
  if (membershipTier && !FITNESS_PLANS.filter((p) => p !== 'none').includes(membershipTier)) {
    throw new ApiError(400, 'Invalid membership tier');
  }
  const user = await User.findByPk(req.user.id);
  const gym = user.gymId ? await Gym.findByPk(user.gymId) : null;
  const tier = membershipTier || user.fitnessPlan;
  let payAmount = amount != null ? Number(amount) : null;
  if (payAmount == null || Number.isNaN(payAmount)) {
    payAmount = tierPrice(gym, tier) ?? tierPrice(gym, 'silver');
  }
  if (payAmount == null || payAmount < 0) throw new ApiError(400, 'Could not determine amount; pass amount or set gym tiers');

  const payment = await Payment.create({
    userId: user.id,
    gymId: user.gymId,
    amount: payAmount,
    method,
    purpose: 'membership',
    status: 'pending',
    membershipTier: tier && tier !== 'none' ? tier : 'silver',
    reference: reference || '',
  });
  res.status(201).json({ success: true, payment });
});

const completeMembershipPaymentMock = asyncHandler(async (req, res) => {
  const payment = await Payment.findOne({
    where: { id: req.params.id, userId: req.user.id, purpose: 'membership' },
  });
  if (!payment) throw new ApiError(404, 'Payment not found');
  if (payment.status === 'completed') return res.json({ success: true, payment });
  payment.status = 'completed';
  payment.reference = payment.reference || `MOCK-${Date.now()}`;
  await payment.save();

  const user = await User.findByPk(req.user.id);
  if (payment.membershipTier && FITNESS_PLANS.includes(payment.membershipTier) && payment.membershipTier !== 'none') {
    user.fitnessPlan = payment.membershipTier;
  }
  user.membershipPaymentStatus = 'active';
  await user.save();
  await notifyUser(user.id, {
    title: 'Membership payment received',
    body: `Your ${payment.membershipTier || 'membership'} payment is confirmed.`,
    type: 'success',
  });
  const gym = await Gym.findByPk(payment.gymId);
  if (gym?.ownerId) {
    await notifyUser(gym.ownerId, {
      title: 'Member payment completed',
      body: `${user.firstName} ${user.lastName} completed a membership payment.`,
      type: 'success',
      meta: {
        event: 'membership.payment.completed',
        memberId: user.id,
        paymentId: payment.id,
        gymId: gym.id,
      },
    });
  }
  res.json({ success: true, payment, user: user.toJSON() });
});

const listMyPayments = asyncHandler(async (req, res) => {
  const items = await Payment.findAll({
    where: { userId: req.user.id },
    order: [['createdAt', 'DESC']],
    limit: 100,
  });
  const user = await User.findByPk(req.user.id);
  res.json({
    success: true,
    items,
    membership: {
      status: user.membershipPaymentStatus,
      fitnessPlan: user.fitnessPlan,
    },
  });
});

module.exports = {
  createMembershipPayment,
  completeMembershipPaymentMock,
  listMyPayments,
};
