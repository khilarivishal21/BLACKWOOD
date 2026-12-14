const ApiError = require('../../utils/ApiError');
const { runInTransaction } = require('../../utils/transaction');
const razorpayService = require('../../services/payment/razorpay.service');
const Booking = require('../bookings/booking.model');
const Hotel = require('../hotels/hotel.model');
const Payment = require('./payment.model');

const roundCurrency = (amount) => Math.round(Number(amount) * 100) / 100;

const ALLOWED_PAYMENT_TRANSITIONS = {
  PENDING: ['PROCESSING', 'PAID', 'FAILED', 'REFUND_PENDING'],
  PROCESSING: ['PAID', 'FAILED', 'REFUND_PENDING'],
  PAID: ['REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED'],
  REFUND_PENDING: ['PARTIALLY_REFUNDED', 'REFUNDED', 'PAID'],
  PARTIALLY_REFUNDED: ['REFUND_PENDING', 'REFUNDED'],
  FAILED: [],
  REFUNDED: [],
};

const formatPayment = (payment) => ({
  id: payment._id.toString(),
  bookingId: payment.bookingId.toString(),
  userId: payment.userId.toString(),
  amount: payment.amount,
  currency: payment.currency,
  method: payment.method,
  status: payment.status,
  provider: payment.provider,
  gatewayOrderId: payment.gatewayOrderId || null,
  gatewayPaymentId: payment.gatewayPaymentId || null,
  transactionId: payment.transactionId || null,
  refundedAmount: payment.refundedAmount || 0,
  refunds: payment.refunds || [],
  latePaymentFlag: Boolean(payment.latePaymentFlag),
  failureReason: payment.failureReason || null,
  paidAt: payment.paidAt || null,
  refundedAt: payment.refundedAt || null,
  createdAt: payment.createdAt,
  updatedAt: payment.updatedAt,
});

const assertPaymentAccess = async (payment, actor) => {
  if (actor.role === 'ADMIN') return;
  if (payment.userId.toString() === actor.id) return;

  if (actor.role === 'HOTEL_OWNER') {
    const booking = await Booking.findById(payment.bookingId).select('hotelId');
    if (booking) {
      const hotel = await Hotel.findById(booking.hotelId).select('ownerId');
      if (hotel?.ownerId && hotel.ownerId.toString() === actor.id) {
        return;
      }
    }
  }

  throw new ApiError(403, 'You are not authorized to access this payment');
};

const createOrder = async (actor, payload, idempotencyKeyInput) => {
  const idempotencyKey =
    (idempotencyKeyInput || payload.idempotencyKey || '').trim() || undefined;

  if (idempotencyKey) {
    const existing = await Payment.findOne({ userId: actor.id, idempotencyKey });
    if (existing) {
      return {
        payment: formatPayment(existing),
        keyId: razorpayService.getPublicKeyId(),
        order: {
          id: existing.gatewayOrderId,
          amount: Math.round(existing.amount * 100),
          currency: existing.currency,
        },
        replayed: true,
      };
    }
  }

  const booking = await Booking.findById(payload.bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }

  if (actor.role !== 'ADMIN' && booking.userId.toString() !== actor.id) {
    throw new ApiError(403, 'You are not authorized to pay for this booking');
  }

  const now = new Date();
  if (
    (booking.status === 'PENDING' || booking.status === 'pending') &&
    booking.expiresAt &&
    booking.expiresAt <= now
  ) {
    booking.status = 'EXPIRED';
    booking.expiredAt = now;
    await booking.save();
    throw new ApiError(409, 'Booking payment hold has expired');
  }

  if (
    booking.status === 'EXPIRED' ||
    booking.status === 'CANCELLED' ||
    booking.status === 'cancelled'
  ) {
    throw new ApiError(409, `Cannot initiate payment for ${booking.status} booking`);
  }

  const alreadyPaid = await Payment.findOne({
    bookingId: booking._id,
    status: { $in: ['PAID', 'paid'] },
  });
  if (alreadyPaid) {
    throw new ApiError(409, 'Booking has already been paid');
  }

  // External gateway call happens OUTSIDE MongoDB transaction
  const order = await razorpayService.createOrder({
    amount: booking.totalAmount,
    currency: booking.currency,
    receipt: booking.bookingReference,
    notes: {
      bookingId: booking._id.toString(),
      bookingReference: booking.bookingReference,
      userId: actor.id,
    },
  });

  try {
    const payment = await runInTransaction(async (session) => {
      if (idempotencyKey) {
        const existingInTx = await Payment.findOne({
          userId: actor.id,
          idempotencyKey,
        }).session(session);
        if (existingInTx) {
          return { doc: existingInTx, replayed: true };
        }
      }

      const [doc] = await Payment.create(
        [
          {
            bookingId: booking._id,
            userId: booking.userId,
            amount: booking.totalAmount,
            currency: booking.currency,
            method: payload.method || 'card',
            status: 'PENDING',
            provider: 'razorpay',
            gatewayOrderId: order.id,
            ...(idempotencyKey ? { idempotencyKey } : {}),
          },
        ],
        { session }
      );

      return { doc, replayed: false };
    });

    return {
      payment: formatPayment(payment.doc),
      keyId: razorpayService.getPublicKeyId(),
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
      },
      replayed: payment.replayed,
    };
  } catch (err) {
    if (
      err.code === 11000 &&
      idempotencyKey &&
      err.keyPattern &&
      err.keyPattern.idempotencyKey
    ) {
      const existing = await Payment.findOne({ userId: actor.id, idempotencyKey });
      if (existing) {
        return {
          payment: formatPayment(existing),
          order: {
            id: existing.gatewayOrderId,
            amount: Math.round(existing.amount * 100),
            currency: existing.currency,
          },
          replayed: true,
        };
      }
    }
    throw err;
  }
};

const verifyPayment = async (
  actor,
  { razorpayOrderId, razorpayPaymentId, razorpaySignature }
) => {
  const existingPayment = await Payment.findOne({ gatewayOrderId: razorpayOrderId });
  if (!existingPayment) {
    throw new ApiError(404, 'Payment order not found');
  }

  if (actor.role !== 'ADMIN' && existingPayment.userId.toString() !== actor.id) {
    throw new ApiError(403, 'You are not authorized to verify this payment');
  }

  if (existingPayment.status === 'PAID' || existingPayment.status === 'paid') {
    const paidBooking = await Booking.findById(existingPayment.bookingId);
    return {
      payment: formatPayment(existingPayment),
      bookingStatus: paidBooking?.status || 'CONFIRMED',
      bookingPaymentStatus: paidBooking?.paymentStatus || 'PAID',
      replayed: true,
    };
  }

  const isSignatureValid = razorpayService.verifyPaymentSignature({
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
    signature: razorpaySignature,
  });

  if (!isSignatureValid) {
    existingPayment.status = 'FAILED';
    existingPayment.failureReason = 'Invalid payment signature';
    await existingPayment.save();
    await Booking.updateOne(
      { _id: existingPayment.bookingId },
      { $set: { paymentStatus: 'FAILED' } }
    );
    throw new ApiError(400, 'Invalid payment signature');
  }

  const txResult = await runInTransaction(async (session) => {
    const payment = await Payment.findById(existingPayment._id).session(session);
    if (payment.status === 'PAID' || payment.status === 'paid') {
      return { payment, replayed: true, latePayment: false };
    }

    const booking = await Booking.findById(payment.bookingId).session(session);
    if (!booking) {
      throw new ApiError(404, 'Associated booking not found');
    }

    if (Math.round(payment.amount * 100) !== Math.round(booking.totalAmount * 100)) {
      throw new ApiError(409, 'Payment amount does not match booking total amount');
    }

    const now = new Date();
    const isExpiredPending =
      (booking.status === 'PENDING' || booking.status === 'pending') &&
      booking.expiresAt &&
      booking.expiresAt <= now;

    if (isExpiredPending) {
      booking.status = 'EXPIRED';
      booking.expiredAt = now;
      await booking.save({ session });
    }

    if (
      isExpiredPending ||
      booking.status === 'EXPIRED' ||
      booking.status === 'CANCELLED' ||
      booking.status === 'cancelled'
    ) {
      payment.status = 'REFUND_PENDING';
      payment.latePaymentFlag = true;
      payment.gatewayPaymentId = razorpayPaymentId;
      payment.transactionId = razorpayPaymentId;
      payment.failureReason = `Payment received for ${booking.status} booking`;
      await payment.save({ session });
      return { payment, replayed: false, latePayment: true };
    }

    payment.status = 'PAID';
    payment.gatewayPaymentId = razorpayPaymentId;
    payment.transactionId = razorpayPaymentId;
    payment.failureReason = undefined;
    payment.paidAt = now;
    await payment.save({ session });

    booking.paymentStatus = 'PAID';
    if (booking.status === 'PENDING' || booking.status === 'pending') {
      booking.status = 'CONFIRMED';
      booking.expiresAt = undefined;
    }
    await booking.save({ session });

    return { payment, replayed: false, latePayment: false };
  });

  if (txResult.latePayment) {
    throw new ApiError(
      409,
      'Booking is expired or cancelled; payment has been flagged as REFUND_PENDING'
    );
  }

  return {
    payment: formatPayment(txResult.payment),
    replayed: txResult.replayed,
  };
};

const handleWebhook = async ({ rawBody, signature, eventId, payload }) => {
  const isValid = razorpayService.verifyWebhookSignature({ rawBody, signature });
  if (!isValid) {
    throw new ApiError(401, 'Invalid webhook signature');
  }

  const eventType = payload?.event;
  const paymentEntity = payload?.payload?.payment?.entity;
  const refundEntity = payload?.payload?.refund?.entity;

  const gatewayOrderId = paymentEntity?.order_id;
  const gatewayPaymentId = paymentEntity?.id || refundEntity?.payment_id;
  const dedupEventId =
    eventId || `${eventType || 'unknown'}:${gatewayPaymentId || gatewayOrderId || 'none'}`;

  if (!gatewayOrderId && !gatewayPaymentId) {
    return { received: true, ignored: true };
  }

  return runInTransaction(async (session) => {
    const query = gatewayOrderId ? { gatewayOrderId } : { gatewayPaymentId };
    const payment = await Payment.findOne(query).session(session);
    if (!payment) {
      return { received: true, ignored: true };
    }

    if ((payment.processedWebhookEventIds || []).includes(dedupEventId)) {
      return { received: true, duplicate: true, paymentId: payment._id.toString() };
    }

    const now = new Date();
    payment.processedWebhookEventIds = [...(payment.processedWebhookEventIds || []), dedupEventId];

    if (eventType === 'payment.captured') {
      if (payment.status === 'PAID' || payment.status === 'paid') {
        await payment.save({ session });
        return { received: true, duplicate: true, paymentId: payment._id.toString() };
      }

      const booking = await Booking.findById(payment.bookingId).session(session);
      const isExpiredPending =
        booking &&
        (booking.status === 'PENDING' || booking.status === 'pending') &&
        booking.expiresAt &&
        booking.expiresAt <= now;

      if (isExpiredPending) {
        booking.status = 'EXPIRED';
        booking.expiredAt = now;
        await booking.save({ session });
      }

      if (
        !booking ||
        isExpiredPending ||
        booking.status === 'EXPIRED' ||
        booking.status === 'CANCELLED' ||
        booking.status === 'cancelled'
      ) {
        payment.status = 'REFUND_PENDING';
        payment.latePaymentFlag = true;
        payment.gatewayPaymentId = gatewayPaymentId;
        payment.transactionId = gatewayPaymentId;
        payment.failureReason = 'Late webhook payment received for inactive booking';
        await payment.save({ session });
        return { received: true, latePayment: true, paymentId: payment._id.toString() };
      }

      payment.status = 'PAID';
      payment.gatewayPaymentId = gatewayPaymentId;
      payment.transactionId = gatewayPaymentId;
      payment.failureReason = undefined;
      payment.paidAt = now;
      await payment.save({ session });

      booking.paymentStatus = 'PAID';
      if (booking.status === 'PENDING' || booking.status === 'pending') {
        booking.status = 'CONFIRMED';
        booking.expiresAt = undefined;
      }
      await booking.save({ session });
    } else if (eventType === 'payment.failed') {
      if (payment.status === 'PENDING' || payment.status === 'PROCESSING') {
        payment.status = 'FAILED';
        payment.failureReason =
          paymentEntity?.error_description || 'Payment failed at gateway';
        await Booking.updateOne(
          { _id: payment.bookingId, paymentStatus: { $ne: 'PAID' } },
          { $set: { paymentStatus: 'FAILED' } },
          { session }
        );
      }
      await payment.save({ session });
    } else if (eventType === 'refund.processed' && refundEntity) {
      const targetRefund = (payment.refunds || []).find((r) => r.refundId === refundEntity.id);
      if (targetRefund) {
        targetRefund.status = 'PROCESSED';
        targetRefund.processedAt = now;
      }
      await payment.save({ session });
    } else {
      await payment.save({ session });
    }

    return { received: true, paymentId: payment._id.toString() };
  });
};

const getPaymentById = async (paymentId, actor) => {
  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw new ApiError(404, 'Payment not found');
  }
  await assertPaymentAccess(payment, actor);
  return formatPayment(payment);
};

const listMyPayments = async (userId, queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 10, 1), 50);
  const skip = (page - 1) * limit;

  const filter = { userId };
  if (queryParams.status) filter.status = queryParams.status;

  const [items, total] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Payment.countDocuments(filter),
  ]);

  return {
    items: items.map(formatPayment),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const initiateRefund = async (paymentId, actor, { amount, reason } = {}) => {
  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw new ApiError(404, 'Payment not found');
  }

  if (actor.role === 'HOTEL_OWNER') {
    await assertPaymentAccess(payment, actor);
  } else if (actor.role !== 'ADMIN') {
    throw new ApiError(403, 'Only ADMIN or owning HOTEL_OWNER can initiate refunds');
  }

  if (
    !['PAID', 'paid', 'PARTIALLY_REFUNDED', 'partially_refunded', 'REFUND_PENDING'].includes(
      payment.status
    )
  ) {
    throw new ApiError(409, `Cannot refund payment in '${payment.status}' status`);
  }

  if (!payment.gatewayPaymentId) {
    throw new ApiError(409, 'Payment does not have a captured gatewayPaymentId to refund');
  }

  const remaining = roundCurrency(payment.amount - (payment.refundedAmount || 0));
  const refundAmount = amount !== undefined ? roundCurrency(amount) : remaining;

  if (refundAmount <= 0 || refundAmount > remaining) {
    throw new ApiError(
      400,
      `Refund amount (${refundAmount}) exceeds remaining refundable balance (${remaining})`
    );
  }

  // Gateway refund call OUTSIDE MongoDB transaction
  const gatewayRefund = await razorpayService.initiateRefund({
    gatewayPaymentId: payment.gatewayPaymentId,
    amount: refundAmount,
    notes: {
      paymentId: payment._id.toString(),
      bookingId: payment.bookingId.toString(),
      reason: reason || 'Refund requested',
    },
  });

  return runInTransaction(async (session) => {
    const lockedPayment = await Payment.findById(payment._id).session(session);
    const now = new Date();
    const updatedRefunded = roundCurrency((lockedPayment.refundedAmount || 0) + refundAmount);
    const isFullRefund = updatedRefunded >= lockedPayment.amount;

    lockedPayment.refundedAmount = updatedRefunded;
    lockedPayment.status = isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
    lockedPayment.refundedAt = now;
    lockedPayment.refunds = [
      ...(lockedPayment.refunds || []),
      {
        refundId: gatewayRefund.id,
        amount: refundAmount,
        status: 'PROCESSED',
        reason: reason || 'Refund processed',
        initiatedBy: actor.id,
        createdAt: now,
        processedAt: now,
      },
    ];
    await lockedPayment.save({ session });

    if (isFullRefund) {
      const booking = await Booking.findById(lockedPayment.bookingId).session(session);
      if (booking && booking.status !== 'CANCELLED' && booking.status !== 'EXPIRED') {
        booking.status = 'CANCELLED';
        booking.cancelledAt = now;
        booking.cancellationReason = reason || 'Full payment refunded';
        await booking.save({ session });
      }
    }

    return formatPayment(lockedPayment);
  });
};

const getRefundStatus = async (paymentId, actor) => {
  const payment = await Payment.findById(paymentId);
  if (!payment) {
    throw new ApiError(404, 'Payment not found');
  }
  await assertPaymentAccess(payment, actor);

  return {
    paymentId: payment._id.toString(),
    bookingId: payment.bookingId.toString(),
    status: payment.status,
    amount: payment.amount,
    refundedAmount: payment.refundedAmount || 0,
    refunds: payment.refunds || [],
    refundedAt: payment.refundedAt || null,
  };
};

module.exports = {
  createOrder,
  verifyPayment,
  handleWebhook,
  getPaymentById,
  listMyPayments,
  initiateRefund,
  getRefundStatus,
  ALLOWED_PAYMENT_TRANSITIONS,
};
