const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Express middleware that converts express-validator failures into ApiError(400).
 */
const validateRequest = (req, _res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array().map((item) => ({
    field: item.path,
    message: item.msg,
  }));

  return next(new ApiError(400, 'Validation failed', errors));
};

module.exports = validateRequest;
