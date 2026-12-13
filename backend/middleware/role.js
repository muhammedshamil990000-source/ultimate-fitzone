const { ApiError } = require('../utils/ApiError');

/**
 * @param {...string} roles Allowed roles (any match passes)
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Not authenticated'));
    }
    if (!roles.length || roles.includes(req.user.role)) {
      return next();
    }
    return next(new ApiError(403, 'Insufficient permissions'));
  };
}

module.exports = { authorize };
