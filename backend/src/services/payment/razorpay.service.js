const crypto = require('crypto');
const Razorpay = require('razorpay');
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');

let customRazorpayClient = null;

const setRazorpayClient = (client) => {
  customRazorpayClient = client;
};

const resetRazorpayClient = () => {
  customRazorpayClient = null;
};

const getKeyId = () => process.env.RAZORPAY_KEY_ID || env.razorpay.keyId || '';
const getKeySecret = () => process.env.RAZORPAY_KEY_SECRET || env.razorpay.keySecret || '';
const getWebhookSecret = () =>
  process.env.RAZORPAY_WEBHOOK_SECRET || env.razorpay.webhookSecret || '';

const getPublicKeyId = () => getKeyId() || null;

const getRazorpayClient = () => {
  if (customRazorpayClient) {
    return customRazorpayClient;
  }

  const keyId = getKeyId();
  const keySecret = getKeySecret();

  if (!keyId || !keySecret) {
    throw new ApiError(
      500,
      'Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured'
    );
  }

  if (process.env.RAZORPAY_TEST_MODE_ONLY !== 'false' && !keyId.startsWith('rzp_test_')) {
    throw new ApiError(
      500,
      'Only Razorpay Test Mode credentials (rzp_test_*) are permitted in this environment'
    );
  }

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
};

const timingSafeHexCompare = (expectedHex, actualHex) => {
  if (!expectedHex || !actualHex || typeof actualHex !== 'string') {
    return false;
  }
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(actualHex.trim(), 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
};

const createOrder = async ({ amount, currency, receipt, notes = {} }) => {
  const client = getRazorpayClient();
  const amountInSubunits = Math.round(Number(amount) * 100);

  if (!Number.isInteger(amountInSubunits) || amountInSubunits < 100) {
    throw new ApiError(400, 'Payment amount must be at least 1.00 unit');
  }

  try {
    const order = await client.orders.create({
      amount: amountInSubunits,
      currency: String(currency || 'INR').toUpperCase(),
      receipt,
      notes,
    });
    return order;
  } catch (err) {
    throw new ApiError(502, `Payment gateway order creation failed: ${err?.message || 'Unknown error'}`);
  }
};

const verifyPaymentSignature = ({ orderId, paymentId, signature }) => {
  const secret = getKeySecret();
  if (!secret) {
    throw new ApiError(500, 'RAZORPAY_KEY_SECRET is not configured');
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  return timingSafeHexCompare(expected, signature);
};

const verifyWebhookSignature = ({ rawBody, signature }) => {
  const secret = getWebhookSecret();
  if (!secret) {
    throw new ApiError(500, 'RAZORPAY_WEBHOOK_SECRET is not configured');
  }
  const bodyBuffer = Buffer.isBuffer(rawBody)
    ? rawBody
    : Buffer.from(typeof rawBody === 'string' ? rawBody : JSON.stringify(rawBody || {}));

  const expected = crypto
    .createHmac('sha256', secret)
    .update(bodyBuffer)
    .digest('hex');

  return timingSafeHexCompare(expected, signature);
};

const initiateRefund = async ({ gatewayPaymentId, amount, notes = {} }) => {
  const client = getRazorpayClient();
  const amountInSubunits = Math.round(Number(amount) * 100);

  if (!Number.isInteger(amountInSubunits) || amountInSubunits <= 0) {
    throw new ApiError(400, 'Refund amount must be greater than 0');
  }

  try {
    return await client.payments.refund(gatewayPaymentId, {
      amount: amountInSubunits,
      notes,
    });
  } catch (err) {
    throw new ApiError(502, `Payment gateway refund failed: ${err?.message || 'Unknown error'}`);
  }
};

module.exports = {
  createOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  initiateRefund,
  getPublicKeyId,
  setRazorpayClient,
  resetRazorpayClient,
};
