const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const paymentService = require('./payment.service');

const createOrder = asyncHandler(async (req, res) => {
  const idempotencyKey = req.get('Idempotency-Key');
  const result = await paymentService.createOrder(req.user, req.body, idempotencyKey);
  const statusCode = result.replayed ? 200 : 201;
  const message = result.replayed
    ? 'Existing payment order returned for idempotency key'
    : 'Payment order created';

  res.status(statusCode).json(new ApiResponse(statusCode, message, result));
});

const verifyPayment = asyncHandler(async (req, res) => {
  const result = await paymentService.verifyPayment(req.user, req.body);
  res
    .status(200)
    .json(new ApiResponse(200, 'Payment verified and booking confirmed', result));
});

const handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.get('x-razorpay-signature');
  const eventId = req.get('x-razorpay-event-id');
  const result = await paymentService.handleWebhook({
    rawBody: req.rawBody,
    signature,
    eventId,
    payload: req.body,
  });
  res.status(200).json(new ApiResponse(200, 'Webhook processed', result));
});

const getMyPayments = asyncHandler(async (req, res) => {
  const result = await paymentService.listMyPayments(req.user.id, req.query);
  res.status(200).json(new ApiResponse(200, 'Payments fetched successfully', result));
});

const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await paymentService.getPaymentById(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, 'Payment fetched successfully', { payment }));
});

const initiateRefund = asyncHandler(async (req, res) => {
  const payment = await paymentService.initiateRefund(
    req.params.id,
    req.user,
    req.body
  );
  res.status(200).json(new ApiResponse(200, 'Refund processed successfully', { payment }));
});

const getRefundStatus = asyncHandler(async (req, res) => {
  const refundInfo = await paymentService.getRefundStatus(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, 'Refund status fetched', refundInfo));
});

module.exports = {
  createOrder,
  verifyPayment,
  handleWebhook,
  getMyPayments,
  getPaymentById,
  initiateRefund,
  getRefundStatus,
};
