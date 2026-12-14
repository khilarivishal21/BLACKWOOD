const crypto = require('crypto');
const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} = require('../../utils/token');
const User = require('../users/user.model');

const MAX_ACTIVE_REFRESH_TOKENS = 5;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const sanitizeUser = (user) => ({
  id: user._id.toString(),
  name: user.fullName,
  fullName: user.fullName,
  email: user.email,
  phone: user.phone || null,
  role: user.role,
  isActive: user.isActive,
  lastLoginAt: user.lastLoginAt || null,
  createdAt: user.createdAt,
});

const pruneAndAppendRefreshToken = (user, rawRefreshToken) => {
  const now = new Date();
  const activeTokens = (user.refreshTokens || []).filter((t) => t.expiresAt > now);
  activeTokens.push({
    tokenHash: hashToken(rawRefreshToken),
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });
  user.refreshTokens = activeTokens.slice(-MAX_ACTIVE_REFRESH_TOKENS);
};

const register = async ({ fullName, name, email, phone, password, role }) => {
  if (role && role !== 'CUSTOMER') {
    throw new ApiError(403, 'Public registration is restricted to CUSTOMER accounts');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'Email is already registered');
  }

  const user = new User({
    fullName: fullName || name,
    email: normalizedEmail,
    phone,
    password,
    role: 'CUSTOMER',
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  pruneAndAppendRefreshToken(user, refreshToken);
  user.lastLoginAt = new Date();

  await user.save();

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  };
};

const login = async ({ email, password, expectedRole = null }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password +refreshTokens');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Contact support.');
  }

  if (expectedRole && user.role !== expectedRole) {
    throw new ApiError(403, `Access denied. ${expectedRole} role required.`);
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  pruneAndAppendRefreshToken(user, refreshToken);
  user.lastLoginAt = new Date();

  await user.save();

  return {
    user: sanitizeUser(user),
    accessToken,
    refreshToken,
  };
};

const refresh = async (rawRefreshToken) => {
  if (!rawRefreshToken) {
    throw new ApiError(401, 'Refresh token is required');
  }

  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Refresh token has expired');
    }
    throw new ApiError(401, 'Invalid refresh token');
  }

  if (payload.type !== 'refresh' || !payload.sub) {
    throw new ApiError(401, 'Invalid refresh token payload');
  }

  const user = await User.findById(payload.sub).select('+refreshTokens');
  if (!user || !user.isActive) {
    throw new ApiError(401, 'User account is inactive or no longer exists');
  }

  const incomingHash = hashToken(rawRefreshToken);
  const now = new Date();
  const matchingToken = (user.refreshTokens || []).find(
    (t) => t.tokenHash === incomingHash && t.expiresAt > now
  );

  if (!matchingToken) {
    // Reuse detection: revoke all active sessions for safety
    user.refreshTokens = [];
    await user.save();
    throw new ApiError(401, 'Refresh token is invalid or has already been rotated');
  }

  // Rotate: remove used token and issue a fresh pair
  user.refreshTokens = user.refreshTokens.filter((t) => t.tokenHash !== incomingHash);
  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);
  pruneAndAppendRefreshToken(user, newRefreshToken);

  await user.save();

  return {
    user: sanitizeUser(user),
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

const logout = async (rawRefreshToken) => {
  if (!rawRefreshToken) return;

  try {
    const payload = verifyRefreshToken(rawRefreshToken);
    if (!payload?.sub) return;

    const incomingHash = hashToken(rawRefreshToken);
    await User.updateOne(
      { _id: payload.sub },
      { $pull: { refreshTokens: { tokenHash: incomingHash } } }
    );
  } catch {
    // Logout should remain idempotent even if token is expired/invalid
  }
};

const forgotPassword = async (email) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail, isActive: true });

  if (!user) {
    return { resetToken: null };
  }

  const rawResetToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetTokenHash = hashToken(rawResetToken);
  user.passwordResetExpiresAt = new Date(
    Date.now() + env.passwordResetExpiresMinutes * 60 * 1000
  );
  await user.save();

  return { resetToken: rawResetToken };
};

const resetPassword = async ({ token, newPassword }) => {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
    isActive: true,
  }).select('+password +refreshTokens +passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new ApiError(400, 'Password reset token is invalid or has expired');
  }

  user.password = newPassword;
  user.passwordChangedAt = new Date();
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.refreshTokens = [];
  await user.save();
};

module.exports = {
  register,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  sanitizeUser,
};
