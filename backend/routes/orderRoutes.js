const express = require('express');
const { body } = require('express-validator');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const orderController = require('../controllers/orderController');

const router = express.Router();

router.post(
  '/',
  protect,
  authorize('member', 'user'),
  [
    body('items').isArray({ min: 1 }),
    body('items.*.productId').isInt(),
    body('items.*.quantity').isInt({ min: 1 }),
  ],
  orderController.createOrder
);
router.get('/', protect, authorize('member', 'user'), orderController.myOrders);
router.post('/:id/pay-mock', protect, authorize('member', 'user'), orderController.mockPay);
router.get('/:id', protect, authorize('member', 'user'), orderController.getOrder);

module.exports = router;
