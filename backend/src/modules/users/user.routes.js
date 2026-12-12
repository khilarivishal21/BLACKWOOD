const express = require('express');
const { authenticate } = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const userController = require('./user.controller');
const {
  updateProfileValidation,
  changePasswordValidation,
} = require('./user.validation');

const router = express.Router();

router.use(authenticate);

router.get('/me', userController.getProfile);

router.patch(
  '/me',
  updateProfileValidation,
  validateRequest,
  userController.updateProfile
);

router.patch(
  '/me/password',
  changePasswordValidation,
  validateRequest,
  userController.changePassword
);

module.exports = router;
