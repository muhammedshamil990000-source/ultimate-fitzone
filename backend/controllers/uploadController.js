const { asyncHandler } = require('../utils/asyncHandler');
const { ApiError } = require('../utils/ApiError');
const { User, TrainerProfile } = require('../models');

const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No file' });
  const url = `/uploads/${req.file.filename}`;
  const user = await User.findByPk(req.user.id);
  user.avatar = url;
  await user.save();
  res.json({ success: true, url, user: user.toJSON() });
});

const uploadProductImage = asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No file' });
  const url = `/uploads/${req.file.filename}`;
  res.json({ success: true, url });
});

const uploadTrainerPhoto = asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No file' });
  const url = `/uploads/${req.file.filename}`;
  const profile = await TrainerProfile.findOne({ where: { userId: req.user.id } });
  if (!profile) throw new ApiError(404, 'Trainer profile not found');
  profile.profilePhoto = url;
  await profile.save();
  res.json({ success: true, url, profile });
});

module.exports = { uploadAvatar, uploadProductImage, uploadTrainerPhoto };
