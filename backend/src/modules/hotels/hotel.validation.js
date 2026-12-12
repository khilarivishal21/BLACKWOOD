const { body, param, query } = require('express-validator');
const { HOTEL_CATEGORIES } = require('../../utils/constants');
const { isValidImageUrl } = require('../../utils/validators');

const protectedHotelFields = [
  'ownerId',
  'approvalStatus',
  'approvedBy',
  'approvedAt',
  'rejectionReason',
  'averageRating',
  'totalReviews',
];

const blockProtectedFields = (extraFields = []) =>
  [...protectedHotelFields, ...extraFields].map((field) =>
    body(field).not().exists().withMessage(`Cannot set protected field: ${field}`)
  );

const hotelIdParamValidation = [
  param('id').isMongoId().withMessage('Valid hotel ID is required'),
];

const createHotelValidation = [
  ...blockProtectedFields(['isActive']),
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Hotel name is required')
    .isLength({ min: 3, max: 120 })
    .withMessage('Hotel name must be between 3 and 120 characters'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Hotel description is required')
    .isLength({ min: 20, max: 2000 })
    .withMessage('Description must be between 20 and 2000 characters'),
  body('category')
    .optional()
    .isIn(HOTEL_CATEGORIES)
    .withMessage(`Category must be one of: ${HOTEL_CATEGORIES.join(', ')}`),
  body('address').isObject().withMessage('Address object is required'),
  body('address.street').trim().notEmpty().withMessage('Street address is required'),
  body('address.city').trim().notEmpty().withMessage('City is required'),
  body('address.state').optional().trim(),
  body('address.country').trim().notEmpty().withMessage('Country is required'),
  body('address.postalCode').optional().trim(),
  body('latitude')
    .optional()
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90'),
  body('longitude')
    .optional()
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180'),
  body('contactNumber')
    .optional()
    .trim()
    .matches(/^\+?[0-9\s-]{7,20}$/)
    .withMessage('Valid contact number is required'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Valid hotel email is required')
    .normalizeEmail(),
  body('starRating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Star rating must be an integer between 1 and 5'),
  body('amenities').optional().isArray().withMessage('Amenities must be an array'),
  body('facilities').optional().isArray().withMessage('Facilities must be an array'),
  body('images')
    .optional()
    .isArray()
    .withMessage('Images must be an array')
    .custom((urls) => urls.every(isValidImageUrl))
    .withMessage('All image URLs must be HTTPS or relative paths'),
  body('policies.checkInTime')
    .optional()
    .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .withMessage('checkInTime must be in HH:MM format'),
  body('policies.checkOutTime')
    .optional()
    .matches(/^([01]\d|2[0-3]):([0-5]\d)$/)
    .withMessage('checkOutTime must be in HH:MM format'),
];

const updateHotelValidation = [
  ...hotelIdParamValidation,
  ...blockProtectedFields(),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage('Hotel name must be between 3 and 120 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 20, max: 2000 })
    .withMessage('Description must be between 20 and 2000 characters'),
  body('category')
    .optional()
    .isIn(HOTEL_CATEGORIES)
    .withMessage(`Category must be one of: ${HOTEL_CATEGORIES.join(', ')}`),
  body('address.street').optional().trim().notEmpty().withMessage('Street cannot be empty'),
  body('address.city').optional().trim().notEmpty().withMessage('City cannot be empty'),
  body('address.country').optional().trim().notEmpty().withMessage('Country cannot be empty'),
  body('latitude')
    .optional()
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude must be between -90 and 90'),
  body('longitude')
    .optional()
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude must be between -180 and 180'),
  body('contactNumber')
    .optional()
    .trim()
    .matches(/^\+?[0-9\s-]{7,20}$/)
    .withMessage('Valid contact number is required'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Valid hotel email is required')
    .normalizeEmail(),
  body('starRating')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Star rating must be an integer between 1 and 5'),
  body('amenities').optional().isArray().withMessage('Amenities must be an array'),
  body('facilities').optional().isArray().withMessage('Facilities must be an array'),
  body('images')
    .optional()
    .isArray()
    .withMessage('Images must be an array')
    .custom((urls) => urls.every(isValidImageUrl))
    .withMessage('All image URLs must be HTTPS or relative paths'),
];

const approvalValidation = [
  ...hotelIdParamValidation,
  body('status')
    .isIn(['APPROVED', 'REJECTED'])
    .withMessage('Approval status must be APPROVED or REJECTED'),
  body('rejectionReason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Rejection reason cannot exceed 500 characters'),
];

const listHotelsValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be 1–50'),
  query('minRating')
    .optional()
    .isFloat({ min: 1, max: 5 })
    .withMessage('minRating must be between 1 and 5'),
  query('category')
    .optional()
    .isIn(HOTEL_CATEGORIES)
    .withMessage(`Category must be one of: ${HOTEL_CATEGORIES.join(', ')}`),
  query('sortBy')
    .optional()
    .isIn(['starRating', 'averageRating', 'createdAt', 'name'])
    .withMessage('Invalid sortBy field'),
  query('order').optional().isIn(['asc', 'desc']).withMessage('Order must be asc or desc'),
];

module.exports = {
  hotelIdParamValidation,
  createHotelValidation,
  updateHotelValidation,
  approvalValidation,
  listHotelsValidation,
};
