const mongoose = require('mongoose');
const {
  ROOM_TYPES,
  ROOM_STATUSES,
  SUPPORTED_CURRENCIES,
} = require('../../utils/constants');
const { isValidImageUrl } = require('../../utils/validators');

const roomImageAssetSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      validate: {
        validator: isValidImageUrl,
        message: 'Image URL must be HTTPS or a relative path',
      },
    },
    publicId: {
      type: String,
      required: true,
      trim: true,
    },
    provider: {
      type: String,
      enum: ['local', 'cloudinary'],
      default: 'local',
    },
  },
  { _id: false }
);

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
      trim: true,
      maxlength: [120, 'Room title cannot exceed 120 characters'],
      default: function () {
        return `${this.type || 'Room'} ${this.roomNumber || ''}`.trim();
      },
    },
    type: {
      type: String,
      alias: 'category',
      required: [true, 'Room category is required'],
      enum: {
        values: ROOM_TYPES,
        message: 'Room category must be DELUXE or PREMIUM',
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
      alias: 'capacity',
      required: [true, 'Maximum occupancy is required'],
      min: [1, 'Maximum occupancy must be at least 1'],
      max: [12, 'Maximum occupancy cannot exceed 12'],
      validate: {
        validator: Number.isInteger,
        message: 'Maximum occupancy must be an integer',
      },
    },
    bedCount: {
      type: Number,
      default: 1,
      min: [1, 'Bed count must be at least 1'],
      max: [10, 'Bed count cannot exceed 10'],
      validate: {
        validator: Number.isInteger,
        message: 'Bed count must be an integer',
      },
    },
    bedType: {
      type: String,
      trim: true,
      default: 'King',
    },
    bedConfiguration: {
      type: String,
      trim: true,
      default: function () {
        const count = this.bedCount || 1;
        const type = this.bedType || 'King';
        return `${count} ${type} Bed${count > 1 ? 's' : ''}`;
      },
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
    imageAssets: {
      type: [roomImageAssetSchema],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: ROOM_STATUSES,
        message: 'Room status must be AVAILABLE, MAINTENANCE, or INACTIVE',
      },
      default: 'AVAILABLE',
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
roomSchema.index({ hotelId: 1, status: 1, type: 1, pricePerNight: 1 });

module.exports = mongoose.model('Room', roomSchema);
