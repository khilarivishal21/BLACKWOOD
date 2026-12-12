const env = require('../config/env');

const normalizeMongooseError = (err) => {
  if (err.name === 'MulterError') {
    return {
      statusCode: 400,
      message: `Upload error: ${err.message}`,
      errors: [],
    };
  }

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return { statusCode: 400, message: 'Database validation failed', errors };
  }

  if (err.name === 'CastError') {
    return {
      statusCode: 400,
      message: `Invalid ${err.path || 'identifier'}: ${err.value}`,
      errors: [],
    };
  }

  if (err.code === 11000) {
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabel = duplicateFields.join(', ') || 'field';
    return {
      statusCode: 409,
      message: `Duplicate value for ${fieldLabel}`,
      errors: duplicateFields.map((field) => ({
        field,
        message: `${field} must be unique`,
      })),
    };
  }

  return null;
};

const errorHandler = (err, _req, res, _next) => {
  const normalized = normalizeMongooseError(err);
  const statusCode = normalized ? normalized.statusCode : err.statusCode || 500;
  const message = normalized ? normalized.message : err.message || 'Internal Server Error';
  const errors = normalized ? normalized.errors : err.errors || [];

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    ...(errors.length > 0 ? { errors } : {}),
    ...(env.nodeEnv === 'development' ? { stack: err.stack } : {}),
  });
};

module.exports = errorHandler;
module.exports.normalizeMongooseError = normalizeMongooseError;
