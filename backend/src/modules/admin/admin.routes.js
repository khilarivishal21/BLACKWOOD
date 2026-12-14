const express = require('express');
const { authenticate, authorize } = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const adminController = require('./admin.controller');
const {
  idParamValidation,
  listUsersValidation,
  toggleActiveValidation,
  listPaymentsValidation,
  listReviewsValidation,
  updateSettingsValidation,
  createReceptionistValidation,
  updateReceptionistValidation,
  adminRoomValidation,
  adminUpdateRoomValidation,
} = require('./admin.validation');

const router = express.Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/overview', adminController.getOverview);

router.get('/users', listUsersValidation, validateRequest, adminController.listUsers);

router.post(
  '/receptionists',
  createReceptionistValidation,
  validateRequest,
  adminController.createReceptionist
);

router.patch(
  '/receptionists/:id',
  updateReceptionistValidation,
  validateRequest,
  adminController.updateReceptionist
);

router.get('/rooms', adminController.listRooms);
router.post('/rooms', adminRoomValidation, validateRequest, adminController.createRoom);
router.patch('/rooms/:id', adminUpdateRoomValidation, validateRequest, adminController.updateRoom);
router.delete('/rooms/:id', idParamValidation, validateRequest, adminController.deleteRoom);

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

router.get('/settings', adminController.getSettings);

router.patch(
  '/settings',
  updateSettingsValidation,
  validateRequest,
  adminController.updateSettings
);

module.exports = router;
