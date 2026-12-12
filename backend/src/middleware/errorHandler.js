const env = require('../config/env');

const errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    ...(err.errors && err.errors.length > 0 ? { errors: err.errors } : {}),
    ...(env.nodeEnv === 'development' ? { stack: err.stack } : {}),
  });
};

module.exports = errorHandler;
