const express = require('express');
const { authenticate, authorize } = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const adminController = require('./admin.controller');
const {
  listUsersValidation,
  toggleActiveValidation,
  listPaymentsValidation,
  listReviewsValidation,
} = require('./admin.validation');

const router = express.Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/overview', adminController.getOverview);

router.get('/users', listUsersValidation, validateRequest, adminController.listUsers);

router.patch(
  '/users/:id/status',
  toggleActiveValidation,
  validateRequest,
  adminController.updateUserStatus
);

router.patch(
  '/hotels/:id/status',
  toggleActiveValidation,
  validateRequest,
  adminController.updateHotelStatus
);

router.get('/payments', listPaymentsValidation, validateRequest, adminController.listPayments);

router.get('/reviews', listReviewsValidation, validateRequest, adminController.listReviews);

module.exports = router;
