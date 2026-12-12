const { body, param, query } = require('express-validator');
const { BOOKING_STATUSES, PAYMENT_METHODS } = require('../../utils/constants');

const bookingIdParamValidation = [
  param('id').isMongoId().withMessage('Valid booking ID is required'),
];

const bookingReferenceParamValidation = [
  param('reference')
    .trim()
    .notEmpty()
    .withMessage('Booking reference is required')
    .isLength({ min: 6, max: 40 })
    .withMessage('Invalid booking reference format'),
];

const availabilityValidation = [
  query('roomId').isMongoId().withMessage('Valid roomId is required'),
  query('hotelId').optional().isMongoId().withMessage('Valid hotelId is required'),
  query('checkInDate').isISO8601().withMessage('Valid ISO checkInDate is required'),
  query('checkOutDate').isISO8601().withMessage('Valid ISO checkOutDate is required'),
];

const createBookingValidation = [
  body('hotelId').isMongoId().withMessage('Valid hotelId is required'),
  body('roomId').isMongoId().withMessage('Valid roomId is required'),
  body('checkInDate').isISO8601().withMessage('Valid ISO checkInDate is required'),
  body('checkOutDate').isISO8601().withMessage('Valid ISO checkOutDate is required'),
  body('guestsCount')
    .isInt({ min: 1, max: 12 })
    .withMessage('guestsCount must be an integer between 1 and 12'),
  body('specialRequests')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Special requests cannot exceed 500 characters'),
  body('paymentMethod')
    .optional()
    .isIn(PAYMENT_METHODS)
    .withMessage(`paymentMethod must be one of: ${PAYMENT_METHODS.join(', ')}`),
  body('idempotencyKey')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('idempotencyKey must be between 1 and 100 characters'),
  body('guestDetails').optional().isObject().withMessage('guestDetails must be an object'),
  body('guestDetails.fullName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Guest fullName must be between 2 and 80 characters'),
  body('guestDetails.email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Valid guest email is required')
    .normalizeEmail(),
  body('guestDetails.phone')
    .optional()
    .trim()
    .matches(/^\+?[0-9\s-]{7,20}$/)
    .withMessage('Valid guest phone number is required'),
];

const listMyBookingsValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be 1–50'),
  query('status')
    .optional()
    .isIn(BOOKING_STATUSES)
    .withMessage(`Status must be one of: ${BOOKING_STATUSES.join(', ')}`),
];

const cancelBookingValidation = [
  ...bookingIdParamValidation,
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Cancellation reason cannot exceed 300 characters'),
];

module.exports = {
  bookingIdParamValidation,
  bookingReferenceParamValidation,
  availabilityValidation,
  createBookingValidation,
  listMyBookingsValidation,
  cancelBookingValidation,
};
