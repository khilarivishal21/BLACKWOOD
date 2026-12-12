const mongoose = require('mongoose');
const { ROOM_TYPES, SUPPORTED_CURRENCIES } = require('../../utils/constants');
const { isValidImageUrl } = require('../../utils/validators');

const roomSchema = new mongoose.Schema(
  {
    hotelId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hotel',
      required: [true, 'Hotel reference is required'],
    },
    roomNumber: {
      type: String,
      required: [true, 'Room number is required'],
      trim: true,
      uppercase: true,
    },
    title: {
      type: String,
      required: [true, 'Room title is required'],
      trim: true,
      maxlength: [120, 'Room title cannot exceed 120 characters'],
    },
    type: {
      type: String,
      required: [true, 'Room type is required'],
      enum: {
        values: ROOM_TYPES,
        message: 'Invalid room type',
      },
    },
    description: {
      type: String,
      required: [true, 'Room description is required'],
      trim: true,
      maxlength: [1500, 'Room description cannot exceed 1500 characters'],
    },
    pricePerNight: {
      type: Number,
      required: [true, 'Price per night is required'],
      min: [1, 'Price per night must be at least 1'],
    },
    currency: {
      type: String,
      enum: {
        values: SUPPORTED_CURRENCIES,
        message: 'Unsupported currency',
      },
      default: 'USD',
    },
    maxOccupancy: {
      type: Number,
      required: [true, 'Maximum occupancy is required'],
      min: [1, 'Maximum occupancy must be at least 1'],
      max: [12, 'Maximum occupancy cannot exceed 12'],
      validate: {
        validator: Number.isInteger,
        message: 'Maximum occupancy must be an integer',
      },
    },
    bedConfiguration: {
      type: String,
      required: [true, 'Bed configuration is required'],
      trim: true,
    },
    sizeSqFt: {
      type: Number,
      min: [50, 'Room size must be at least 50 sq ft'],
    },
    amenities: {
      type: [String],
      default: [],
      set: (items) =>
        Array.isArray(items)
          ? items.map((item) => (typeof item === 'string' ? item.trim() : item)).filter(Boolean)
          : [],
    },
    images: {
      type: [String],
      default: [],
      validate: {
        validator: (urls) => urls.every(isValidImageUrl),
        message: 'All image URLs must be HTTPS or relative paths',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Incremented inside booking transactions to serialize concurrent reservations per room
    bookingLockVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

roomSchema.index({ hotelId: 1, roomNumber: 1 }, { unique: true });
roomSchema.index({ hotelId: 1, isActive: 1, pricePerNight: 1 });

module.exports = mongoose.model('Room', roomSchema);
