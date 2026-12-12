const ApiError = require('../../utils/ApiError');
const { sanitizeUser } = require('../auth/auth.service');
const User = require('./user.model');

const getProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw new ApiError(404, 'User not found');
  }
  return sanitizeUser(user);
};

const updateProfile = async (userId, { fullName, phone }) => {
  const updates = {};
  if (fullName !== undefined) updates.fullName = fullName;
  if (phone !== undefined) updates.phone = phone;

  if (Object.keys(updates).length === 0) {
    throw new ApiError(400, 'At least one updatable field (fullName or phone) is required');
  }

  const user = await User.findOneAndUpdate(
    { _id: userId, isActive: true },
    { $set: updates },
    { returnDocument: 'after', runValidators: true }
  );

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return sanitizeUser(user);
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  if (currentPassword === newPassword) {
    throw new ApiError(400, 'New password must be different from current password');
  }

  const user = await User.findOne({ _id: userId, isActive: true }).select(
    '+password +refreshTokens'
  );
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(401, 'Current password is incorrect');
  }

  user.password = newPassword;
  user.passwordChangedAt = new Date();
  user.refreshTokens = [];
  await user.save();
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
};
