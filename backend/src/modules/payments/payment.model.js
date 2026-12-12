const mongoose = require('mongoose');
const {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  SUPPORTED_CURRENCIES,
} = require('../../utils/constants');

const paymentSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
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
      required: [true, 'Payment method is required'],
      enum: {
        values: PAYMENT_METHODS,
        message: 'Invalid payment method',
      },
    },
    status: {
      type: String,
      enum: {
        values: PAYMENT_STATUSES,
        message: 'Invalid payment status',
      },
      default: 'pending',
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
    provider: {
      type: String,
      trim: true,
    },
    paidAt: {
      type: Date,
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
paymentSchema.index(
  { bookingId: 1 },
  { unique: true, partialFilterExpression: { status: 'paid' } }
);
paymentSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Payment', paymentSchema);
