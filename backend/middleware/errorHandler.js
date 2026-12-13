const { ApiError } = require('../utils/ApiError');

/**
 * Central Express error handler (MVC layer).
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  if (process.env.NODE_ENV !== 'production') {
    console.error(err);
  } else if (status >= 500) {
    console.error(err);
  }
  res.status(status).json({
    success: false,
    message,
    details: err.details || undefined,
  });
}

function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

module.exports = { errorHandler, notFound };
