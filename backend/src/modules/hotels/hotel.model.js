const mongoose = require('mongoose');
const {
  HOTEL_CATEGORIES,
  HOTEL_APPROVAL_STATUSES,
} = require('../../utils/constants');
const { isValidImageUrl } = require('../../utils/validators');

const addressSchema = new mongoose.Schema(
  {
    street: {
      type: String,
      required: [true, 'Street address is required'],
      trim: true,
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    state: {
      type: String,
      trim: true,
    },
    country: {
      type: String,
      required: [true, 'Country is required'],
      trim: true,
    },
    postalCode: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
);

const policiesSchema = new mongoose.Schema(
  {
    checkInTime: {
      type: String,
      default: '15:00',
      trim: true,
    },
    checkOutTime: {
      type: String,
      default: '11:00',
      trim: true,
    },
    cancellationHours: {
      type: Number,
      default: 24,
      min: [0, 'Cancellation hours cannot be negative'],
    },
  },
  { _id: false }
);

const imageAssetSchema = new mongoose.Schema(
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

const locationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      validate: {
        validator: (coords) =>
          !coords ||
          coords.length === 0 ||
          (coords.length === 2 &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90),
        message: 'Location coordinates must be [longitude, latitude]',
      },
    },
  },
  { _id: false }
);

const hotelSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    name: {
      type: String,
      required: [true, 'Hotel name is required'],
      trim: true,
      minlength: [3, 'Hotel name must be at least 3 characters'],
      maxlength: [120, 'Hotel name cannot exceed 120 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Hotel slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be URL-safe lowercase alphanumeric'],
    },
    description: {
      type: String,
      required: [true, 'Hotel description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    category: {
      type: String,
      enum: {
        values: HOTEL_CATEGORIES,
        message: 'Invalid hotel category',
      },
      default: 'LUXURY',
    },
    address: {
      type: addressSchema,
      required: [true, 'Hotel address is required'],
    },
    location: {
      type: locationSchema,
    },
    contactNumber: {
      type: String,
      trim: true,
      match: [/^\+?[0-9\s-]{7,20}$/, 'Please provide a valid contact number'],
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid hotel email'],
    },
    starRating: {
      type: Number,
      required: [true, 'Star rating is required'],
      min: [1, 'Star rating must be at least 1'],
      max: [5, 'Star rating cannot exceed 5'],
      validate: {
        validator: Number.isInteger,
        message: 'Star rating must be an integer',
      },
    },
    amenities: {
      type: [String],
      default: [],
      set: (items) =>
        Array.isArray(items)
          ? items.map((item) => (typeof item === 'string' ? item.trim() : item)).filter(Boolean)
          : [],
    },
    facilities: {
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
      type: [imageAssetSchema],
      default: [],
    },
    policies: {
      type: policiesSchema,
      default: () => ({}),
    },
    averageRating: {
      type: Number,
      default: 0,
      min: [0, 'Average rating cannot be negative'],
      max: [5, 'Average rating cannot exceed 5'],
    },
    totalReviews: {
      type: Number,
      default: 0,
      min: [0, 'Total reviews cannot be negative'],
    },
    approvalStatus: {
      type: String,
      enum: {
        values: HOTEL_APPROVAL_STATUSES,
        message: 'Approval status must be PENDING, APPROVED, or REJECTED',
      },
      default: 'PENDING',
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    approvedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Rejection reason cannot exceed 500 characters'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

hotelSchema.index({ 'address.city': 1, isActive: 1, starRating: -1 });
hotelSchema.index({ approvalStatus: 1, isActive: 1, category: 1, starRating: -1 });
hotelSchema.index({ ownerId: 1, createdAt: -1 });
hotelSchema.index({ location: '2dsphere' }, { sparse: true });
hotelSchema.index({
  name: 'text',
  'address.city': 'text',
  'address.country': 'text',
  description: 'text',
});

module.exports = mongoose.model('Hotel', hotelSchema);
