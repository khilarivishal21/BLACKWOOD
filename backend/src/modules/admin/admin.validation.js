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

const updateSettingsValidation = [
  body('taxRate')
    .optional()
    .isFloat({ min: 0, max: 0.5 })
    .withMessage('taxRate must be between 0 and 0.5'),
  body('pendingHoldMinutes')
    .optional()
    .isInt({ min: 5, max: 60 })
    .withMessage('pendingHoldMinutes must be between 5 and 60'),
  body('maintenanceMode')
    .optional()
    .isBoolean()
    .withMessage('maintenanceMode must be a boolean'),
];

const { passwordRules } = require('../auth/auth.validation');

const createReceptionistValidation = [
  (req, _res, next) => {
    if (!req.body.fullName && req.body.name) {
      req.body.fullName = req.body.name;
    }
    next();
  },
  body('fullName')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Valid email is required')
    .normalizeEmail(),
  body('phone')
    .optional()
    .trim()
    .matches(/^\+?[0-9\s-]{7,20}$/)
    .withMessage('Valid phone number is required'),
  passwordRules('password'),
];

const updateReceptionistValidation = [
  ...idParamValidation,
  body('fullName').optional().trim().isLength({ min: 2, max: 80 }),
  body('name').optional().trim().isLength({ min: 2, max: 80 }),
  body('phone')
    .optional()
    .trim()
    .matches(/^\+?[0-9\s-]{7,20}$/)
    .withMessage('Valid phone number is required'),
  body('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
];

const adminRoomValidation = [
  body('roomNumber').trim().notEmpty().withMessage('Room number is required'),
  body('title').optional().trim().isLength({ min: 2, max: 120 }),
  body('category')
    .isIn(['DELUXE', 'PREMIUM'])
    .withMessage('Category must be DELUXE or PREMIUM'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 1500 })
    .withMessage('Description must be 10–1500 characters'),
  body('pricePerNight').isFloat({ min: 1 }).withMessage('Price must be >= 1'),
  body('capacity').isInt({ min: 1, max: 12 }).withMessage('Capacity must be 1–12'),
  body('bedConfiguration').optional().trim(),
  body('amenities').optional().isArray(),
  body('images').optional().isArray(),
  body('status')
    .optional()
    .isIn(['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE', 'INACTIVE']),
];

const adminUpdateRoomValidation = [
  ...idParamValidation,
  body('roomNumber').optional().trim().notEmpty(),
  body('title').optional().trim().isLength({ min: 2, max: 120 }),
  body('category').optional().isIn(['DELUXE', 'PREMIUM']),
  body('description').optional().trim().isLength({ min: 10, max: 1500 }),
  body('pricePerNight').optional().isFloat({ min: 1 }),
  body('capacity').optional().isInt({ min: 1, max: 12 }),
  body('bedConfiguration').optional().trim(),
  body('amenities').optional().isArray(),
  body('images').optional().isArray(),
  body('status')
    .optional()
    .isIn(['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE', 'INACTIVE']),
];

module.exports = {
  idParamValidation,
  listUsersValidation,
  toggleActiveValidation,
  listPaymentsValidation,
  listReviewsValidation,
  updateSettingsValidation,
  createReceptionistValidation,
  updateReceptionistValidation,
  adminRoomValidation,
  adminUpdateRoomValidation,
};
