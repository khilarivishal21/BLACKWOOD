const mongoose = require('mongoose');

const platformSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'global',
    },
    taxRate: {
      type: Number,
      default: 0.12,
      min: [0, 'Tax rate cannot be negative'],
      max: [0.5, 'Tax rate cannot exceed 50%'],
    },
    pendingHoldMinutes: {
      type: Number,
      default: 15,
      min: [5, 'Pending hold must be at least 5 minutes'],
      max: [60, 'Pending hold cannot exceed 60 minutes'],
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model('PlatformSetting', platformSettingSchema);
