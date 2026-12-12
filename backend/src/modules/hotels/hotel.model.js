const mongoose = require('mongoose');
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

const hotelSchema = new mongoose.Schema(
  {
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
    address: {
      type: addressSchema,
      required: [true, 'Hotel address is required'],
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
      set: (items) => items.map((item) => item.trim()).filter(Boolean),
    },
    images: {
      type: [String],
      default: [],
      validate: {
        validator: (urls) => urls.every(isValidImageUrl),
        message: 'All image URLs must be HTTPS or relative paths',
      },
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
hotelSchema.index({
  name: 'text',
  'address.city': 'text',
  'address.country': 'text',
  description: 'text',
});

module.exports = mongoose.model('Hotel', hotelSchema);
