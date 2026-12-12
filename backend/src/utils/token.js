const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('./ApiError');

const ensureSecret = (secret, name) => {
  if (!secret) {
    throw new ApiError(500, `${name} is not configured`);
  }
  return secret;
};

const signAccessToken = (user) => {
  const secret = ensureSecret(env.jwtAccessSecret, 'JWT_ACCESS_SECRET');
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      type: 'access',
    },
    secret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
};

const signRefreshToken = (user) => {
  const secret = ensureSecret(env.jwtRefreshSecret, 'JWT_REFRESH_SECRET');
  const jti = crypto.randomBytes(16).toString('hex');
  return jwt.sign(
    {
      sub: user._id.toString(),
      jti,
      type: 'refresh',
    },
    secret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
};

const verifyAccessToken = (token) => {
  const secret = ensureSecret(env.jwtAccessSecret, 'JWT_ACCESS_SECRET');
  return jwt.verify(token, secret);
};

const verifyRefreshToken = (token) => {
  const secret = ensureSecret(env.jwtRefreshSecret, 'JWT_REFRESH_SECRET');
  return jwt.verify(token, secret);
};

const hashToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');

const getRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: 'lax',
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
  getRefreshCookieOptions,
};
