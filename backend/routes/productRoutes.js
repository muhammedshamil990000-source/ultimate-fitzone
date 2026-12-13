const express = require('express');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const productController = require('../controllers/productController');

const router = express.Router();
router.use(protect, authorize('member', 'user', 'trainer', 'owner', 'admin'));

router.get('/', productController.listPublic);
router.get('/:id', productController.getOne);

module.exports = router;
