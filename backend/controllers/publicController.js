const { Op, fn, col } = require('sequelize');
const { User, Gym, TrainerProfile, sequelize } = require('../models');
const { asyncHandler } = require('../utils/asyncHandler');

const listTrainers = asyncHandler(async (req, res) => {
  const { search, gymId } = req.query;
  const where = { role: 'trainer', isActive: true };
  if (gymId) where.gymId = gymId;
  if (search) {
    const s = `%${search.toLowerCase()}%`;
    where[Op.or] = [
      sequelize.where(fn('lower', col('User.firstName')), { [Op.like]: s }),
      sequelize.where(fn('lower', col('User.lastName')), { [Op.like]: s }),
      sequelize.where(fn('lower', col('User.email')), { [Op.like]: s }),
    ];
  }
  const items = await User.findAll({
    where,
    attributes: ['id', 'firstName', 'lastName', 'email', 'gymId', 'phone'],
    include: [
      { model: Gym, as: 'gym', attributes: ['id', 'name', 'city'], required: false },
      {
        model: TrainerProfile,
        as: 'trainerProfile',
        required: false,
        attributes: [
          'bio',
          'specialties',
          'certifications',
          'yearsExperience',
          'profilePhoto',
          'contactDetails',
          'availableTimings',
        ],
      },
    ],
    limit: 50,
  });
  res.json({ success: true, items });
});

module.exports = { listTrainers };
