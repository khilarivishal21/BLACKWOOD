const { param, query } = require('express-validator');
const { HOTEL_CATEGORIES, ROOM_TYPES } = require('../../utils/constants');

const SORT_OPTIONS = [
  'price_asc',
  'price_desc',
  'rating',
  'popular',
  'newest',
  'recommended',
];

const noSqlSafeString = (field) =>
  query(field)
    .optional()
    .isString()
    .withMessage(`${field} must be a string`)
    .trim()
    .isLength({ max: 120 })
    .withMessage(`${field} cannot exceed 120 characters`);

const dateAndGuestParams = [
  query('checkIn').optional().isISO8601().withMessage('checkIn must be a valid ISO-8601 date'),
  query('checkOut').optional().isISO8601().withMessage('checkOut must be a valid ISO-8601 date'),
  query().custom((q) => {
    if ((q.checkIn && !q.checkOut) || (!q.checkIn && q.checkOut)) {
      throw new Error('Both checkIn and checkOut must be provided together');
    }
    return true;
  }),
  query('adults').optional().isInt({ min: 1, max: 30 }).withMessage('adults must be 1–30'),
  query('children').optional().isInt({ min: 0, max: 20 }).withMessage('children must be 0–20'),
  query('rooms').optional().isInt({ min: 1, max: 10 }).withMessage('rooms must be 1–10'),
];

const searchHotelsValidation = [
  noSqlSafeString('city'),
  noSqlSafeString('q'),
  noSqlSafeString('search'),
  noSqlSafeString('location'),
  noSqlSafeString('amenities'),
  query('category')
    .optional()
    .isIn(HOTEL_CATEGORIES)
    .withMessage(`category must be one of: ${HOTEL_CATEGORIES.join(', ')}`),
  query('roomType')
    .optional()
    .isIn(ROOM_TYPES)
    .withMessage('Invalid roomType'),
  query('minPrice').optional().isFloat({ min: 0 }).withMessage('minPrice must be >= 0'),
  query('maxPrice').optional().isFloat({ min: 0 }).withMessage('maxPrice must be >= 0'),
  query().custom((q) => {
    if (
      q.minPrice !== undefined &&
      q.maxPrice !== undefined &&
      Number(q.maxPrice) < Number(q.minPrice)
    ) {
      throw new Error('maxPrice must be greater than or equal to minPrice');
    }
    return true;
  }),
  query('rating').optional().isFloat({ min: 1, max: 5 }).withMessage('rating must be 1–5'),
  query('starRating').optional().isInt({ min: 1, max: 5 }).withMessage('starRating must be 1–5'),
  ...dateAndGuestParams,
  query('sort')
    .optional()
    .isIn(SORT_OPTIONS)
    .withMessage(`sort must be one of: ${SORT_OPTIONS.join(', ')}`),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit must be 1–50'),
];

const searchHotelDetailValidation = [
  param('hotelId').isMongoId().withMessage('Valid hotelId is required'),
  ...dateAndGuestParams,
];

const searchAvailabilityValidation = [
  query('hotelId').isMongoId().withMessage('Valid hotelId is required'),
  query('roomId').optional().isMongoId().withMessage('Valid roomId is required'),
  query('checkIn').isISO8601().withMessage('Valid ISO checkIn date is required'),
  query('checkOut').isISO8601().withMessage('Valid ISO checkOut date is required'),
  query('adults').optional().isInt({ min: 1, max: 30 }).withMessage('adults must be 1–30'),
  query('children').optional().isInt({ min: 0, max: 20 }).withMessage('children must be 0–20'),
  query('rooms').optional().isInt({ min: 1, max: 10 }).withMessage('rooms must be 1–10'),
  query('roomType').optional().isIn(ROOM_TYPES).withMessage('Invalid roomType'),
  query('minPrice').optional().isFloat({ min: 0 }).withMessage('minPrice must be >= 0'),
  query('maxPrice').optional().isFloat({ min: 0 }).withMessage('maxPrice must be >= 0'),
];

const suggestionsValidation = [
  query('q')
    .isString()
    .withMessage('Query string q is required')
    .trim()
    .isLength({ min: 1, max: 80 })
    .withMessage('q must be between 1 and 80 characters'),
];

module.exports = {
  searchHotelsValidation,
  searchHotelDetailValidation,
  searchAvailabilityValidation,
  suggestionsValidation,
  SORT_OPTIONS,
};
