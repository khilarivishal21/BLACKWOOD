const mongoose = require('mongoose');
const {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  SUPPORTED_CURRENCIES,
} = require('../../utils/constants');

const refundRecordSchema = new mongoose.Schema(
  {
    refundId: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    status: {
      type: String,
      enum: ['REFUND_PENDING', 'PROCESSED', 'FAILED'],
      default: 'PROCESSED',
    },
    reason: { type: String, trim: true, maxlength: 300 },
    initiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdAt: { type: Date, default: Date.now },
    processedAt: { type: Date },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      alias: 'booking',
      ref: 'Booking',
      required: [true, 'Booking reference is required'],
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0, 'Payment amount cannot be negative'],
    },
    currency: {
      type: String,
      enum: {
        values: SUPPORTED_CURRENCIES,
        message: 'Unsupported currency',
      },
      default: 'USD',
    },
    method: {
      type: String,
      alias: 'paymentMethod',
      required: [true, 'Payment method is required'],
      enum: {
        values: PAYMENT_METHODS,
        message: 'Invalid payment method',
      },
      default: 'card',
    },
    status: {
      type: String,
      alias: 'paymentStatus',
      enum: {
        values: PAYMENT_STATUSES,
        message: 'Invalid payment status',
      },
      default: 'PENDING',
    },
    provider: {
      type: String,
      trim: true,
      default: 'razorpay',
    },
    gatewayOrderId: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    gatewayPaymentId: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    transactionId: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: [100, 'Idempotency key cannot exceed 100 characters'],
    },
    refundedAmount: {
      type: Number,
      default: 0,
      min: [0, 'Refunded amount cannot be negative'],
    },
    refunds: {
      type: [refundRecordSchema],
      default: [],
    },
    processedWebhookEventIds: {
      type: [String],
      default: [],
    },
    latePaymentFlag: {
      type: Boolean,
      default: false,
    },
    failureReason: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    paidAt: {
      type: Date,
      alias: 'paymentDate',
    },
    refundedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

paymentSchema.index({ bookingId: 1, status: 1 });
paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.index(
  { bookingId: 1 },
  { unique: true, partialFilterExpression: { status: { $in: ['PAID', 'paid'] } } }
);
paymentSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Payment', paymentSchema);
