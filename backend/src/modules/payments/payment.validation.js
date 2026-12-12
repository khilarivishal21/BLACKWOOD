const { body, param, query } = require('express-validator');
const { PAYMENT_METHODS, PAYMENT_STATUSES } = require('../../utils/constants');

const paymentIdParamValidation = [
  param('id').isMongoId().withMessage('Valid payment ID is required'),
];

const createOrderValidation = [
  body('bookingId').isMongoId().withMessage('Valid bookingId is required'),
  body('method')
    .optional()
    .isIn(PAYMENT_METHODS)
    .withMessage(`method must be one of: ${PAYMENT_METHODS.join(', ')}`),
  body('idempotencyKey')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('idempotencyKey must be between 1 and 100 characters'),
  body('amount').not().exists().withMessage('Cannot supply payment amount from client'),
  body('currency').not().exists().withMessage('Cannot supply currency from client'),
  body('status').not().exists().withMessage('Cannot set payment status from client'),
];

const verifyPaymentValidation = [
  body('razorpayOrderId').trim().notEmpty().withMessage('razorpayOrderId is required'),
  body('razorpayPaymentId').trim().notEmpty().withMessage('razorpayPaymentId is required'),
  body('razorpaySignature').trim().notEmpty().withMessage('razorpaySignature is required'),
];

const listMyPaymentsValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be 1–50'),
  query('status')
    .optional()
    .isIn(PAYMENT_STATUSES)
    .withMessage('Invalid payment status filter'),
];

const refundValidation = [
  ...paymentIdParamValidation,
  body('amount')
    .optional()
    .isFloat({ gt: 0 })
    .withMessage('Refund amount must be greater than 0'),
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Refund reason cannot exceed 300 characters'),
];

module.exports = {
  paymentIdParamValidation,
  createOrderValidation,
  verifyPaymentValidation,
  listMyPaymentsValidation,
  refundValidation,
};
