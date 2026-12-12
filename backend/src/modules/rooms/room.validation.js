const { body, param, query } = require('express-validator');
const {
  ROOM_TYPES,
  ROOM_STATUSES,
  SUPPORTED_CURRENCIES,
} = require('../../utils/constants');
const { isValidImageUrl } = require('../../utils/validators');

const protectedRoomFields = ['hotelId', 'bookingLockVersion'];

const blockProtectedRoomFields = () =>
  protectedRoomFields.map((field) =>
    body(field).not().exists().withMessage(`Cannot set protected field: ${field}`)
  );

const hotelIdParamValidation = [
  param('hotelId').isMongoId().withMessage('Valid hotelId is required'),
];

const hotelAndRoomParamValidation = [
  ...hotelIdParamValidation,
  param('roomId').isMongoId().withMessage('Valid roomId is required'),
];

const createRoomValidation = [
  ...hotelIdParamValidation,
  ...blockProtectedRoomFields(),
  body('roomNumber')
    .trim()
    .notEmpty()
    .withMessage('Room number is required')
    .isLength({ min: 1, max: 20 })
    .withMessage('Room number must be 1–20 characters'),
  body('title')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Title must be 2–120 characters'),
  body('type')
    .trim()
    .isIn(ROOM_TYPES)
    .withMessage('Invalid room type'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Room description is required')
    .isLength({ max: 1500 })
    .withMessage('Description cannot exceed 1500 characters'),
  body('pricePerNight')
    .isFloat({ min: 1 })
    .withMessage('pricePerNight must be at least 1'),
  body('currency')
    .optional()
    .isIn(SUPPORTED_CURRENCIES)
    .withMessage(`Currency must be one of: ${SUPPORTED_CURRENCIES.join(', ')}`),
  body('maxOccupancy')
    .isInt({ min: 1, max: 12 })
    .withMessage('maxOccupancy must be an integer between 1 and 12'),
  body('bedCount')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('bedCount must be an integer between 1 and 10'),
  body('bedType')
    .optional()
    .trim()
    .isLength({ min: 2, max: 40 })
    .withMessage('bedType must be 2–40 characters'),
  body('bedConfiguration').optional().trim(),
  body('sizeSqFt')
    .optional()
    .isFloat({ min: 50 })
    .withMessage('sizeSqFt must be at least 50'),
  body('amenities').optional().isArray().withMessage('Amenities must be an array'),
  body('images')
    .optional()
    .isArray()
    .withMessage('Images must be an array')
    .custom((urls) => urls.every(isValidImageUrl))
    .withMessage('All image URLs must be HTTPS or relative paths'),
  body('status')
    .optional()
    .isIn(ROOM_STATUSES)
    .withMessage(`Status must be one of: ${ROOM_STATUSES.join(', ')}`),
];

const updateRoomValidation = [
  ...hotelAndRoomParamValidation,
  ...blockProtectedRoomFields(),
  body('roomNumber')
    .optional()
    .trim()
    .isLength({ min: 1, max: 20 })
    .withMessage('Room number must be 1–20 characters'),
  body('title')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Title must be 2–120 characters'),
  body('type').optional().trim().isIn(ROOM_TYPES).withMessage('Invalid room type'),
  body('description')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Description cannot be empty')
    .isLength({ max: 1500 })
    .withMessage('Description cannot exceed 1500 characters'),
  body('pricePerNight')
    .optional()
    .isFloat({ min: 1 })
    .withMessage('pricePerNight must be at least 1'),
  body('currency')
    .optional()
    .isIn(SUPPORTED_CURRENCIES)
    .withMessage(`Currency must be one of: ${SUPPORTED_CURRENCIES.join(', ')}`),
  body('maxOccupancy')
    .optional()
    .isInt({ min: 1, max: 12 })
    .withMessage('maxOccupancy must be an integer between 1 and 12'),
  body('bedCount')
    .optional()
    .isInt({ min: 1, max: 10 })
    .withMessage('bedCount must be an integer between 1 and 10'),
  body('bedType').optional().trim().isLength({ min: 2, max: 40 }),
  body('bedConfiguration').optional().trim(),
  body('sizeSqFt').optional().isFloat({ min: 50 }),
  body('amenities').optional().isArray().withMessage('Amenities must be an array'),
  body('images')
    .optional()
    .isArray()
    .withMessage('Images must be an array')
    .custom((urls) => urls.every(isValidImageUrl))
    .withMessage('All image URLs must be HTTPS or relative paths'),
];

const updateRoomStatusValidation = [
  ...hotelAndRoomParamValidation,
  body('status')
    .isIn(ROOM_STATUSES)
    .withMessage(`Status must be one of: ${ROOM_STATUSES.join(', ')}`),
];

const listRoomsValidation = [
  ...hotelIdParamValidation,
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be 1–50'),
  query('type').optional().isIn(ROOM_TYPES).withMessage('Invalid room type'),
  query('status').optional().isIn(ROOM_STATUSES).withMessage('Invalid room status'),
  query('minPrice').optional().isFloat({ min: 0 }).withMessage('minPrice must be >= 0'),
  query('maxPrice').optional().isFloat({ min: 0 }).withMessage('maxPrice must be >= 0'),
  query('sortBy')
    .optional()
    .isIn(['pricePerNight', 'createdAt', 'roomNumber'])
    .withMessage('Invalid sortBy field'),
  query('order').optional().isIn(['asc', 'desc']).withMessage('Order must be asc or desc'),
];

module.exports = {
  hotelIdParamValidation,
  hotelAndRoomParamValidation,
  createRoomValidation,
  updateRoomValidation,
  updateRoomStatusValidation,
  listRoomsValidation,
};
