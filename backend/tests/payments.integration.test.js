const { describe, it, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const mongoose = require('mongoose');

const { connectDB } = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/modules/users/user.model');
const Hotel = require('../src/modules/hotels/hotel.model');
const Room = require('../src/modules/rooms/room.model');
const Booking = require('../src/modules/bookings/booking.model');
const Payment = require('../src/modules/payments/payment.model');
const authService = require('../src/modules/auth/auth.service');
const razorpayService = require('../src/services/payment/razorpay.service');

const futureDateISO = (daysFromNow) => {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

describe('Phase 8: Payment Management, Razorpay & Refunds Integration', () => {
  let server;
  let baseUrl;
  let user1Token;
  let user2Token;
  let adminToken;
  let hotelId;
  let roomId;
  const createdEmails = [];

  const origKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const origWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const TEST_KEY_SECRET = 'test_rzp_key_secret_123';
  const TEST_WEBHOOK_SECRET = 'test_rzp_webhook_secret_456';

  const signPayment = (orderId, paymentId) =>
    crypto
      .createHmac('sha256', TEST_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

  const signWebhook = (rawBody) =>
    crypto
      .createHmac('sha256', TEST_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

  before(async () => {
    process.env.RAZORPAY_KEY_SECRET = TEST_KEY_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;

    const conn = await connectDB();
    assert.equal(conn.connected, true);

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
        resolve();
      });
    });

    const tag = Date.now();
    const u1 = `pay.user1.${tag}@blackwood.test`;
    const u2 = `pay.user2.${tag}@blackwood.test`;
    const o1 = `pay.owner.${tag}@blackwood.test`;
    const a1 = `pay.admin.${tag}@blackwood.test`;
    createdEmails.push(u1, u2, o1, a1);

    const [, , owner] = await User.create([
      { fullName: 'Pay Guest 1', email: u1, password: 'Password123', role: 'CUSTOMER' },
      { fullName: 'Pay Guest 2', email: u2, password: 'Password123', role: 'CUSTOMER' },
      { fullName: 'Pay Staff', email: o1, password: 'Password123', role: 'RECEPTIONIST' },
      { fullName: 'Pay Admin', email: a1, password: 'Password123', role: 'ADMIN' },
    ]);

    user1Token = (await authService.login({ email: u1, password: 'Password123' })).accessToken;
    user2Token = (await authService.login({ email: u2, password: 'Password123' })).accessToken;
    adminToken = (await authService.login({ email: a1, password: 'Password123' })).accessToken;

    const hotel = await Hotel.create({
      ownerId: owner._id,
      name: `Blackwood Pay Hotel ${tag}`,
      slug: `blackwood-pay-hotel-${tag}`,
      description: 'Luxury property for Phase 8 Razorpay payment integration tests.',
      address: { street: '1 Marine Dr', city: 'Mumbai', country: 'India' },
      starRating: 5,
      approvalStatus: 'APPROVED',
      isActive: true,
    });
    hotelId = hotel._id.toString();

    const room = await Room.create({
      hotelId: hotel._id,
      roomNumber: 'PAY-101',
      title: 'Imperial Premium Room',
      type: 'PREMIUM',
      description: 'Premium room for payment tests.',
      pricePerNight: 500,
      currency: 'INR',
      maxOccupancy: 2,
      status: 'AVAILABLE',
      isActive: true,
    });
    roomId = room._id.toString();
  });

  afterEach(() => {
    razorpayService.resetRazorpayClient();
  });

  after(async () => {
    process.env.RAZORPAY_KEY_SECRET = origKeySecret;
    process.env.RAZORPAY_WEBHOOK_SECRET = origWebhookSecret;
    if (hotelId) {
      const bookingIds = await Booking.find({ hotelId }).distinct('_id');
      await Payment.deleteMany({ bookingId: { $in: bookingIds } });
      await Booking.deleteMany({ hotelId });
      await Room.deleteMany({ hotelId });
      await Hotel.deleteOne({ _id: hotelId });
    }
    if (createdEmails.length > 0) {
      await User.deleteMany({ email: { $in: createdEmails } });
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.close();
  });

  const apiFetch = async (urlPath, { method = 'GET', body, token, headers = {} } = {}) => {
    const reqHeaders = { 'Content-Type': 'application/json', ...headers };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;

    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  };

  const mockGateway = () => {
    let orderSeq = 0;
    let refundSeq = 0;
    razorpayService.setRazorpayClient({
      orders: {
        create: async ({ amount, currency, receipt }) => {
          orderSeq += 1;
          return { id: `order_mock_${Date.now()}_${orderSeq}`, amount, currency, receipt };
        },
      },
      payments: {
        refund: async (_paymentId, { amount }) => {
          refundSeq += 1;
          return { id: `rfnd_mock_${Date.now()}_${refundSeq}`, amount, status: 'processed' };
        },
      },
    });
  };

  it('handles order creation, idempotency, signature verification, concurrent verify, and refunds', async () => {
    mockGateway();

    // Create PENDING booking (2 nights * 500 + 12% tax = 1120 INR)
    const bRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: {
        hotelId,
        roomId,
        checkInDate: futureDateISO(10),
        checkOutDate: futureDateISO(12),
        guestsCount: 2,
      },
    });
    assert.equal(bRes.status, 201);
    const bookingId = bRes.data.data.booking.id;

    // Unauthorized user cannot create order for user1's booking
    const unauthOrder = await apiFetch('/payments/create-order', {
      method: 'POST',
      token: user2Token,
      body: { bookingId },
    });
    assert.equal(unauthOrder.status, 403);

    // Create order with Idempotency-Key
    const idemKey = `pay-idem-${Date.now()}`;
    const ord1 = await apiFetch('/payments/create-order', {
      method: 'POST',
      token: user1Token,
      headers: { 'Idempotency-Key': idemKey },
      body: { bookingId, method: 'upi' },
    });
    assert.equal(ord1.status, 201);
    const paymentId = ord1.data.data.payment.id;
    const rzpOrderId = ord1.data.data.order.id;
    assert.equal(ord1.data.data.payment.status, 'PENDING');
    assert.equal(ord1.data.data.order.amount, 112000);

    // Idempotent replay returns existing order
    const ordReplay = await apiFetch('/payments/create-order', {
      method: 'POST',
      token: user1Token,
      headers: { 'Idempotency-Key': idemKey },
      body: { bookingId, method: 'upi' },
    });
    assert.equal(ordReplay.status, 200);
    assert.equal(ordReplay.data.data.replayed, true);
    assert.equal(ordReplay.data.data.payment.id, paymentId);

    // Concurrent verify requests: one succeeds, others replay cleanly without duplicate PAID records
    const rzpPaymentId = `pay_mock_${Date.now()}`;
    const signature = signPayment(rzpOrderId, rzpPaymentId);

    const verifyResults = await Promise.all([
      apiFetch('/payments/verify', {
        method: 'POST',
        token: user1Token,
        body: { razorpayOrderId: rzpOrderId, razorpayPaymentId: rzpPaymentId, razorpaySignature: signature },
      }),
      apiFetch('/payments/verify', {
        method: 'POST',
        token: user1Token,
        body: { razorpayOrderId: rzpOrderId, razorpayPaymentId: rzpPaymentId, razorpaySignature: signature },
      }),
    ]);
    assert.ok(verifyResults.every((r) => r.status === 200));

    // Booking must now be CONFIRMED and Payment PAID
    const bAfter = await apiFetch(`/bookings/${bookingId}/status`, { token: user1Token });
    assert.equal(bAfter.data.data.status, 'CONFIRMED');

    const pGet = await apiFetch(`/payments/${paymentId}`, { token: user1Token });
    assert.equal(pGet.status, 200);
    assert.equal(pGet.data.data.payment.status, 'PAID');

    // Duplicate order on already-paid booking rejected with 409
    const dupPaidOrder = await apiFetch('/payments/create-order', {
      method: 'POST',
      token: user1Token,
      body: { bookingId },
    });
    assert.equal(dupPaidOrder.status, 409);

    // Unauthorized user cannot access payment or initiate refund
    const unauthGet = await apiFetch(`/payments/${paymentId}`, { token: user2Token });
    assert.equal(unauthGet.status, 403);

    const unauthRefund = await apiFetch(`/payments/${paymentId}/refund`, {
      method: 'POST',
      token: user1Token,
      body: { amount: 500 },
    });
    assert.equal(unauthRefund.status, 403);

    // Partial refund by ADMIN -> PARTIALLY_REFUNDED
    const partRefund = await apiFetch(`/payments/${paymentId}/refund`, {
      method: 'POST',
      token: adminToken,
      body: { amount: 500, reason: 'Partial goodwill adjustment' },
    });
    assert.equal(partRefund.status, 200);
    assert.equal(partRefund.data.data.payment.status, 'PARTIALLY_REFUNDED');
    assert.equal(partRefund.data.data.payment.refundedAmount, 500);

    // Remaining full refund -> REFUNDED + Booking CANCELLED
    const fullRefund = await apiFetch(`/payments/${paymentId}/refund`, {
      method: 'POST',
      token: adminToken,
      body: { reason: 'Guest cancelled stay' },
    });
    assert.equal(fullRefund.status, 200);
    assert.equal(fullRefund.data.data.payment.status, 'REFUNDED');
    assert.equal(fullRefund.data.data.payment.refundedAmount, 1120);

    const bCancelled = await apiFetch(`/bookings/${bookingId}/status`, { token: user1Token });
    assert.equal(bCancelled.data.data.status, 'CANCELLED');

    const refundStatus = await apiFetch(`/payments/${paymentId}/refund`, { token: user1Token });
    assert.equal(refundStatus.status, 200);
    assert.equal(refundStatus.data.data.refunds.length, 2);

    const myPayments = await apiFetch('/payments/my-payments?page=1&limit=5', { token: user1Token });
    assert.equal(myPayments.status, 200);
    assert.ok(myPayments.data.data.items.some((p) => p.id === paymentId));
  });

  it('rejects invalid signatures, handles failed payments, webhook deduplication, and late-payment expired bookings', async () => {
    mockGateway();

    // 1. Invalid signature marks payment FAILED
    const b1 = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: {
        hotelId,
        roomId,
        checkInDate: futureDateISO(20),
        checkOutDate: futureDateISO(22),
        guestsCount: 1,
      },
    });
    const ord1 = await apiFetch('/payments/create-order', {
      method: 'POST',
      token: user1Token,
      body: { bookingId: b1.data.data.booking.id },
    });
    const badVerify = await apiFetch('/payments/verify', {
      method: 'POST',
      token: user1Token,
      body: {
        razorpayOrderId: ord1.data.data.order.id,
        razorpayPaymentId: 'pay_bad_123',
        razorpaySignature: 'invalid_hex_signature',
      },
    });
    assert.equal(badVerify.status, 400);
    const failedDoc = await Payment.findById(ord1.data.data.payment.id);
    assert.equal(failedDoc.status, 'FAILED');

    // 2. Webhook: invalid signature -> 401; valid payment.failed + duplicate event deduplication
    const ord2 = await apiFetch('/payments/create-order', {
      method: 'POST',
      token: user1Token,
      body: { bookingId: b1.data.data.booking.id },
    });
    const whBody = JSON.stringify({
      event: 'payment.failed',
      payload: {
        payment: {
          entity: {
            id: `pay_wh_fail_${Date.now()}`,
            order_id: ord2.data.data.order.id,
            error_description: 'Insufficient funds',
          },
        },
      },
    });
    const badWh = await fetch(`${baseUrl}/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': 'wrong_sig' },
      body: whBody,
    });
    assert.equal(badWh.status, 401);

    const whEventId = `evt_${Date.now()}`;
    const whSig = signWebhook(whBody);
    const goodWh = await fetch(`${baseUrl}/payments/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': whSig,
        'x-razorpay-event-id': whEventId,
      },
      body: whBody,
    });
    assert.equal(goodWh.status, 200);

    const dupWh = await fetch(`${baseUrl}/payments/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': whSig,
        'x-razorpay-event-id': whEventId,
      },
      body: whBody,
    });
    const dupWhJson = await dupWh.json();
    assert.equal(dupWh.status, 200);
    assert.equal(dupWhJson.data.duplicate, true);

    // 3. Late payment for expired booking -> REFUND_PENDING + 409
    const bExp = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: {
        hotelId,
        roomId,
        checkInDate: futureDateISO(30),
        checkOutDate: futureDateISO(32),
        guestsCount: 1,
      },
    });
    const expBookingId = bExp.data.data.booking.id;
    const ordExp = await apiFetch('/payments/create-order', {
      method: 'POST',
      token: user1Token,
      body: { bookingId: expBookingId },
    });

    // Expire booking after order creation
    await Booking.updateOne(
      { _id: expBookingId },
      { $set: { expiresAt: new Date(Date.now() - 60 * 1000) } }
    );

    const latePayId = `pay_late_${Date.now()}`;
    const lateVerify = await apiFetch('/payments/verify', {
      method: 'POST',
      token: user1Token,
      body: {
        razorpayOrderId: ordExp.data.data.order.id,
        razorpayPaymentId: latePayId,
        razorpaySignature: signPayment(ordExp.data.data.order.id, latePayId),
      },
    });
    assert.equal(lateVerify.status, 409);

    const latePaymentDoc = await Payment.findById(ordExp.data.data.payment.id);
    assert.equal(latePaymentDoc.status, 'REFUND_PENDING');
    assert.equal(latePaymentDoc.latePaymentFlag, true);
  });

  it('uses Razorpay Test Mode .env credentials for live sandbox orders, rejects live keys, and never exposes secrets', async () => {
    razorpayService.resetRazorpayClient();

    // Reject live keys in Test Mode
    const prevKeyId = process.env.RAZORPAY_KEY_ID;
    process.env.RAZORPAY_KEY_ID = 'rzp_live_blocked_key';
    await assert.rejects(
      () =>
        razorpayService.createOrder({
          amount: 500,
          currency: 'INR',
          receipt: `rcpt_live_guard_${Date.now()}`,
        }),
      (err) => err.statusCode === 500 && /Test Mode/i.test(err.message)
    );
    process.env.RAZORPAY_KEY_ID = prevKeyId;

    // Verify real Razorpay Test Mode API credentials from .env
    process.env.RAZORPAY_KEY_SECRET = origKeySecret;
    assert.ok(
      process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_ID.startsWith('rzp_test_'),
      'RAZORPAY_KEY_ID must be a Test Mode key (rzp_test_*)'
    );

    const liveSandboxOrder = await razorpayService.createOrder({
      amount: 500,
      currency: 'INR',
      receipt: `bw_test_${Date.now()}`,
      notes: { environment: 'test_mode_verification' },
    });
    assert.ok(liveSandboxOrder.id.startsWith('order_'));
    assert.equal(liveSandboxOrder.amount, 50000);
    assert.equal(liveSandboxOrder.currency, 'INR');

    // Verify keyId is returned safely and secrets are never exposed on API response
    const bookingRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: {
        hotelId,
        roomId,
        checkInDate: futureDateISO(35),
        checkOutDate: futureDateISO(37),
        guestsCount: 1,
      },
    });
    assert.equal(bookingRes.status, 201);

    const orderRes = await apiFetch('/payments/create-order', {
      method: 'POST',
      token: user1Token,
      body: { bookingId: bookingRes.data.data.booking.id },
    });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.data.data.keyId, process.env.RAZORPAY_KEY_ID);
    const serialized = JSON.stringify(orderRes.data);
    assert.equal(serialized.includes(origKeySecret), false);
    assert.equal(serialized.includes(TEST_WEBHOOK_SECRET), false);
  });
});
