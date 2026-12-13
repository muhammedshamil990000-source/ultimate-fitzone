const express = require('express');
const { body } = require('express-validator');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const ownerController = require('../controllers/ownerController');
const { upload } = require('../middleware/upload');
const uploadController = require('../controllers/uploadController');

const router = express.Router();
router.use(protect, authorize('owner'));

router.patch('/gym', [body('name').optional().trim()], ownerController.updateGym);
router.get('/trainers', ownerController.listTrainers);
router.post(
  '/trainers',
  [
    body('email').isEmail(),
    body('password').isLength({ min: 8 }),
    body('firstName').trim().notEmpty(),
    body('lastName').trim().notEmpty(),
  ],
  ownerController.addTrainer
);
router.get('/products', ownerController.listProducts);
router.post('/products/image', upload.single('file'), uploadController.uploadProductImage);
router.post(
  '/products',
  [
    body('name').optional().trim(),
    body('category').optional().isIn(['protein', 'supplements', 'equipment', 'accessories']),
    body('price').optional().isFloat({ min: 0 }),
    body('stock').optional().isInt({ min: 0 }),
  ],
  ownerController.upsertProduct
);
router.delete('/products/:id', ownerController.deleteProduct);
router.get('/orders', ownerController.ownerOrders);
router.patch('/orders/:id', [body('status').isIn(['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'])], ownerController.updateOrderStatus);
router.get('/memberships', ownerController.memberships);
router.patch(
  '/members/:id',
  [
    body('assignedTrainerId').optional().isInt(),
    body('isActive').optional().isBoolean(),
    body('fitnessPlan').optional().isIn(['none', 'silver', 'gold', 'premium']),
    body('membershipPaymentStatus').optional().isIn(['none', 'active', 'lapsed']),
  ],
  ownerController.updateMember
);
router.patch('/trainers/:id', [body('isActive').optional().isBoolean()], ownerController.updateTrainerStaff);

router.get('/finance/summary', ownerController.financeSummary);
router.get('/finance/payments', ownerController.listGymPayments);
router.get('/expenses', ownerController.listExpenses);
router.post(
  '/expenses',
  [body('amount').isFloat({ min: 0.01 }), body('category').optional().trim(), body('description').optional().trim()],
  ownerController.addExpense
);

module.exports = router;
