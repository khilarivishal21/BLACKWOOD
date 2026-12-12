const { body, param, query } = require('express-validator');
const {
  USER_ROLES,
  PAYMENT_STATUSES,
  REVIEW_STATUSES,
} = require('../../utils/constants');

const idParamValidation = [
  param('id').isMongoId().withMessage('Valid ID is required'),
];

const paginationValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be 1–50'),
];

const listUsersValidation = [
  ...paginationValidation,
  query('role').optional().isIn(USER_ROLES).withMessage('Invalid role filter'),
  query('isActive').optional().isIn(['true', 'false']).withMessage('isActive must be true or false'),
];

const toggleActiveValidation = [
  ...idParamValidation,
  body('isActive').isBoolean().withMessage('isActive boolean is required'),
];

const listPaymentsValidation = [
  ...paginationValidation,
  query('status').optional().isIn(PAYMENT_STATUSES).withMessage('Invalid payment status'),
];

const listReviewsValidation = [
  ...paginationValidation,
  query('status').optional().isIn(REVIEW_STATUSES).withMessage('Invalid review status'),
];

module.exports = {
  idParamValidation,
  listUsersValidation,
  toggleActiveValidation,
  listPaymentsValidation,
  listReviewsValidation,
};
