const express = require('express');
const { authenticate, authorize } = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const receptionController = require('./reception.controller');
const {
  idParamValidation,
  listReservationsValidation,
  createCustomerValidation,
  walkInBookingValidation,
  assignRoomValidation,
  updateRoomStatusValidation,
  offlinePaymentValidation,
} = require('./reception.validation');

const router = express.Router();

// Strictly Receptionist & Admin operational desk (Customers blocked)
router.use(authenticate, authorize('RECEPTIONIST', 'ADMIN'));

router.get('/overview', receptionController.getOverview);
router.get(
  '/reservations',
  listReservationsValidation,
  validateRequest,
  receptionController.listReservations
);
router.get(
  '/reservations/:id/receipt',
  idParamValidation,
  validateRequest,
  receptionController.getReceipt
);
router.patch(
  '/reservations/:id/assign-room',
  assignRoomValidation,
  validateRequest,
  receptionController.assignRoom
);
router.patch(
  '/reservations/:id/check-in',
  idParamValidation,
  validateRequest,
  receptionController.checkInGuest
);
router.patch(
  '/reservations/:id/check-out',
  idParamValidation,
  validateRequest,
  receptionController.checkOutGuest
);

router.get('/customers', receptionController.listCustomers);
router.post(
  '/customers',
  createCustomerValidation,
  validateRequest,
  receptionController.registerCustomer
);

router.post(
  '/walk-in',
  walkInBookingValidation,
  validateRequest,
  receptionController.createWalkInBooking
);

router.get('/rooms', receptionController.listRooms);
router.patch(
  '/rooms/:roomId/status',
  updateRoomStatusValidation,
  validateRequest,
  receptionController.updateRoomStatus
);

router.get('/payments', receptionController.listPayments);
router.post(
  '/payments/offline',
  offlinePaymentValidation,
  validateRequest,
  receptionController.recordOfflinePayment
);

module.exports = router;
