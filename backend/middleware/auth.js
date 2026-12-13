const jwt = require('jsonwebtoken');
const { ApiError } = require('../utils/ApiError');
const { User } = require('../models');
const { asyncHandler } = require('../utils/asyncHandler');

function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    throw new ApiError(401, 'Authentication required');
  }
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new ApiError(401, 'Invalid or expired token');
  }
  const user = await User.findByPk(payload.sub);
  if (!user || !user.isActive) {
    throw new ApiError(401, 'User not found or inactive');
  }
  req.user = user;
  req.token = token;
  next();
});

/** Optional auth: sets req.user if valid Bearer token present */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next();
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(payload.sub);
    if (user && user.isActive) req.user = user;
  } catch {
    /* ignore */
  }
  next();
});

module.exports = { protect, optionalAuth, signToken };
