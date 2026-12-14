const { rateLimit } = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const { getRedisClient } = require('../config/redis');

const createRateLimiter = ({
  windowMs,
  max,
  message,
  prefix = 'rl:bw:',
  store,
}) => {
  let resolvedStore = store;

  if (!resolvedStore) {
    const redis = getRedisClient();
    if (redis) {
      resolvedStore = new RedisStore({
        prefix,
        sendCommand: (...args) =>
          typeof redis.sendCommand === 'function'
            ? redis.sendCommand(args)
            : redis.call(...args),
      });
    }
  }

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    ...(resolvedStore ? { store: resolvedStore } : {}),
    passOnStoreError: true,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        statusCode: 429,
        message,
      });
    },
  });
};

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  prefix: 'rl:auth:',
  message: 'Too many authentication requests. Please try again later.',
});

const strictAuthRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  prefix: 'rl:auth-strict:',
  message: 'Too many attempts. Please wait 15 minutes before trying again.',
});

const searchRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 120,
  prefix: 'rl:search:',
  message: 'Too many search requests. Please try again shortly.',
});

const apiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 500,
  prefix: 'rl:api:',
  message: 'Too many API requests. Please slow down.',
});

module.exports = {
  createRateLimiter,
  authRateLimiter,
  strictAuthRateLimiter,
  searchRateLimiter,
  apiRateLimiter,
};
