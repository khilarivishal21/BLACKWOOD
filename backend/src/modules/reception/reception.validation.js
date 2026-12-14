const { body, param, query } = require('express-validator');
const { passwordRules } = require('../auth/auth.validation');

const idParamValidation = [param('id').isMongoId().withMessage('Valid ID is required')];
const roomIdParamValidation = [param('roomId').isMongoId().withMessage('Valid roomId is required')];

const listReservationsValidation = [
  query('search').optional().trim().isLength({ max: 80 }),
  query('status').optional().trim(),
  query('scope').optional().isIn(['all', 'arrivals', 'departures', 'upcoming']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
];

const createCustomerValidation = [
  (req, _res, next) => {
    if (!req.body.fullName && req.body.name) {
      req.body.fullName = req.body.name;
    }
    next();
  },
  body('fullName').trim().isLength({ min: 2, max: 80 }).withMessage('Customer name is required'),
  body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('phone')
    .optional()
    .trim()
    .matches(/^\+?[0-9\s-]{7,20}$/)
    .withMessage('Valid phone number is required'),
  passwordRules('password'),
];

const walkInBookingValidation = [
  body('customerId').isMongoId().withMessage('Valid customerId is required'),
  body('roomId').isMongoId().withMessage('Valid roomId is required'),
  body('checkInDate').isISO8601().withMessage('Valid checkInDate is required'),
  body('checkOutDate').isISO8601().withMessage('Valid checkOutDate is required'),
  body('guestsCount').isInt({ min: 1, max: 12 }).withMessage('guestsCount must be 1–12'),
  body('specialRequests').optional().trim().isLength({ max: 500 }),
  body('recordOfflinePayment').optional().isBoolean(),
  body('paymentMethod')
    .optional()
    .isIn(['card', 'upi', 'netbanking', 'wallet', 'pay_at_hotel'])
    .withMessage('Invalid payment method'),
];

const assignRoomValidation = [
  ...idParamValidation,
  body('roomId').isMongoId().withMessage('Valid roomId is required'),
];

const updateRoomStatusValidation = [
  ...roomIdParamValidation,
  body('status')
    .isIn(['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'])
    .withMessage('Operational status must be AVAILABLE, OCCUPIED, CLEANING, or MAINTENANCE'),
];

const offlinePaymentValidation = [
  body('bookingId').isMongoId().withMessage('Valid bookingId is required'),
  body('paymentMethod')
    .isIn(['card', 'upi', 'netbanking', 'wallet', 'pay_at_hotel'])
    .withMessage('Invalid payment method'),
  body('transactionId').optional().trim().isLength({ min: 3, max: 80 }),
];

module.exports = {
  idParamValidation,
  listReservationsValidation,
  createCustomerValidation,
  walkInBookingValidation,
  assignRoomValidation,
  updateRoomStatusValidation,
  offlinePaymentValidation,
};
