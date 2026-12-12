const { rateLimit } = require('express-rate-limit');

const buildLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        statusCode: 429,
        message,
      });
    },
  });

const authRateLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication requests. Please try again later.',
});

const strictAuthRateLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many attempts. Please wait 15 minutes before trying again.',
});

module.exports = {
  authRateLimiter,
  strictAuthRateLimiter,
};
