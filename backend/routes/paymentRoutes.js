const express = require('express');
const { body } = require('express-validator');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const paymentController = require('../controllers/paymentController');

const router = express.Router();
router.use(protect, authorize('member', 'user'));

router.get('/', paymentController.listMyPayments);
router.post(
  '/membership',
  [
    body('method').isIn(['upi', 'credit_card', 'debit_card', 'net_banking']),
    body('membershipTier').optional().isIn(['silver', 'gold', 'premium']),
    body('amount').optional().isFloat({ min: 0 }),
    body('reference').optional().trim(),
  ],
  paymentController.createMembershipPayment
);
router.post('/:id/complete-mock', paymentController.completeMembershipPaymentMock);

module.exports = router;
