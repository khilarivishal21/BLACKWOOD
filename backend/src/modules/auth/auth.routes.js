const express = require('express');
const validateRequest = require('../../middleware/validateRequest');
const { authRateLimiter, strictAuthRateLimiter } = require('../../middleware/rateLimiter');
const authController = require('./auth.controller');
const {
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
} = require('./auth.validation');

const router = express.Router();

router.post(
  '/register',
  strictAuthRateLimiter,
  registerValidation,
  validateRequest,
  authController.register
);

router.post(
  '/login',
  strictAuthRateLimiter,
  loginValidation,
  validateRequest,
  authController.login
);

router.post(
  '/login/customer',
  strictAuthRateLimiter,
  loginValidation,
  validateRequest,
  authController.loginWithRole('CUSTOMER')
);

router.post(
  '/login/receptionist',
  strictAuthRateLimiter,
  loginValidation,
  validateRequest,
  authController.loginWithRole('RECEPTIONIST')
);

router.post(
  '/login/admin',
  strictAuthRateLimiter,
  loginValidation,
  validateRequest,
  authController.loginWithRole('ADMIN')
);

router.post('/refresh', authRateLimiter, authController.refresh);

router.post('/logout', authRateLimiter, authController.logout);

router.post(
  '/forgot-password',
  strictAuthRateLimiter,
  forgotPasswordValidation,
  validateRequest,
  authController.forgotPassword
);

router.post(
  '/reset-password',
  strictAuthRateLimiter,
  resetPasswordValidation,
  validateRequest,
  authController.resetPassword
);

module.exports = router;
