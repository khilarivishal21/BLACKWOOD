const mongoose = require('mongoose');
const { SUPPORTED_CURRENCIES } = require('../../utils/constants');

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
    },
    bookingReference: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    hotelSnapshot: {
      name: { type: String, required: true, trim: true },
      address: { type: String, required: true, trim: true },
      phone: { type: String, trim: true },
      email: { type: String, trim: true },
      gstin: { type: String, trim: true },
    },
    customerSnapshot: {
      name: { type: String, required: true, trim: true },
      email: { type: String, trim: true },
      phone: { type: String, trim: true },
    },
    roomSnapshot: {
      roomNumber: { type: String, required: true, trim: true },
      category: { type: String, required: true, trim: true },
      title: { type: String, trim: true },
    },
    stayDetails: {
      checkInDate: { type: Date, required: true },
      checkOutDate: { type: Date, required: true },
      nights: { type: Number, required: true, min: 1 },
      guestsCount: { type: Number, required: true, min: 1 },
    },
    billing: {
      nightlyRate: { type: Number, required: true, min: 0 },
      subtotal: { type: Number, required: true, min: 0 },
      taxAmount: { type: Number, required: true, min: 0 },
      taxRatePercent: { type: Number, required: true, min: 0 },
      discountAmount: { type: Number, default: 0, min: 0 },
      totalAmount: { type: Number, required: true, min: 0 },
      amountPaid: { type: Number, default: 0, min: 0 },
      balanceDue: { type: Number, default: 0, min: 0 },
      currency: {
        type: String,
        enum: SUPPORTED_CURRENCIES,
        default: 'INR',
      },
    },
    paymentSummary: {
      paymentStatus: { type: String, required: true, default: 'PENDING' },
      paymentMethod: { type: String, trim: true },
      transactionId: { type: String, trim: true },
      paidAt: { type: Date },
    },
    invoiceStatus: {
      type: String,
      enum: ['ISSUED', 'PAID', 'PARTIALLY_PAID', 'CANCELLED', 'REFUNDED'],
      default: 'ISSUED',
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

invoiceSchema.index({ bookingReference: 1 });
invoiceSchema.index({ userId: 1, issuedAt: -1 });
invoiceSchema.index({ invoiceStatus: 1, issuedAt: -1 });

module.exports = mongoose.model('Invoice', invoiceSchema);
