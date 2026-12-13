const express = require('express');
const { protect } = require('../middleware/auth');
const publicController = require('../controllers/publicController');

const router = express.Router();
router.use(protect);

router.get('/trainers', publicController.listTrainers);

module.exports = router;
