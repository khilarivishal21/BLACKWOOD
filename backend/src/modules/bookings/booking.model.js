const mongoose = require('mongoose');
const { BOOKING_STATUSES, SUPPORTED_CURRENCIES } = require('../../utils/constants');

const guestDetailsSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      trim: true,
      maxlength: [80, 'Guest name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Valid guest email is required'],
    },
    phone: {
      type: String,
      trim: true,
      match: [/^\+?[0-9\s-]{7,20}$/, 'Valid guest phone number is required'],
    },
  },
  { _id: false }
);

const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, required: true },
    previousStatus: { type: String },
    newStatus: { type: String },
    reason: { type: String, trim: true, maxlength: 300 },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      alias: 'bookingId',
      required: [true, 'Booking reference is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: [100, 'Idempotency key cannot exceed 100 characters'],
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      alias: 'customer',
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    hotelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hotel',
      required: [true, 'Hotel reference is required'],
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      alias: 'room',
      ref: 'Room',
      required: [true, 'Room reference is required'],
    },
    checkInDate: {
      type: Date,
      alias: 'checkIn',
      required: [true, 'Check-in date is required'],
    },
    checkOutDate: {
      type: Date,
      alias: 'checkOut',
      required: [true, 'Check-out date is required'],
      validate: {
        validator: function (value) {
          return this.checkInDate && value > this.checkInDate;
        },
        message: 'Check-out date must be after check-in date',
      },
    },
    nights: {
      type: Number,
      required: [true, 'Number of nights is required'],
      min: [1, 'Stay must be at least 1 night'],
      validate: {
        validator: Number.isInteger,
        message: 'Nights must be an integer',
      },
    },
    guestsCount: {
      type: Number,
      alias: 'guests',
      required: [true, 'Guests count is required'],
      min: [1, 'At least 1 guest is required'],
      validate: {
        validator: Number.isInteger,
        message: 'Guests count must be an integer',
      },
    },
    pricePerNightSnapshot: {
      type: Number,
      required: [true, 'Price snapshot is required'],
      min: [1, 'Price snapshot must be at least 1'],
    },
    taxAmount: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Tax amount cannot be negative'],
    },
    totalAmount: {
      type: Number,
      required: [true, 'Total amount is required'],
      min: [1, 'Total amount must be at least 1'],
    },
    currency: {
      type: String,
      enum: {
        values: SUPPORTED_CURRENCIES,
        message: 'Unsupported currency',
      },
      default: 'USD',
    },
    status: {
      type: String,
      alias: 'bookingStatus',
      enum: {
        values: BOOKING_STATUSES,
        message: 'Invalid booking status',
      },
      default: 'PENDING',
    },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'],
      default: 'PENDING',
    },
    specialRequests: {
      type: String,
      trim: true,
      maxlength: [500, 'Special requests cannot exceed 500 characters'],
    },
    guestDetails: {
      type: guestDetailsSchema,
    },
    expiresAt: {
      type: Date,
    },
    expiredAt: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: [300, 'Cancellation reason cannot exceed 300 characters'],
    },
    auditLogs: {
      type: [auditLogSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

bookingSchema.index({ roomId: 1, status: 1, checkInDate: 1, checkOutDate: 1 });
bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ hotelId: 1, status: 1, checkInDate: 1 });
bookingSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);
bookingSchema.index(
  { expiresAt: 1 },
  { partialFilterExpression: { status: 'PENDING' } }
);

module.exports = mongoose.model('Booking', bookingSchema);
