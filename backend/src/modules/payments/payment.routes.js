const express = require('express');
const { authenticate, authorize } = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const paymentController = require('./payment.controller');
const {
  paymentIdParamValidation,
  createOrderValidation,
  verifyPaymentValidation,
  listMyPaymentsValidation,
  refundValidation,
} = require('./payment.validation');

const router = express.Router();

// Razorpay webhook (public, HMAC-SHA256 signature verified)
router.post('/webhook', paymentController.handleWebhook);

// Authenticated payment routes
router.use(authenticate);

router.post(
  '/create-order',
  createOrderValidation,
  validateRequest,
  paymentController.createOrder
);

router.post(
  '/verify',
  verifyPaymentValidation,
  validateRequest,
  paymentController.verifyPayment
);

router.get(
  '/my-payments',
  listMyPaymentsValidation,
  validateRequest,
  paymentController.getMyPayments
);

router.get(
  '/:id',
  paymentIdParamValidation,
  validateRequest,
  paymentController.getPaymentById
);

router.post(
  '/:id/refund',
  authorize('ADMIN', 'HOTEL_OWNER'),
  refundValidation,
  validateRequest,
  paymentController.initiateRefund
);

router.get(
  '/:id/refund',
  paymentIdParamValidation,
  validateRequest,
  paymentController.getRefundStatus
);

module.exports = router;
