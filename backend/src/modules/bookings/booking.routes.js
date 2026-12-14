const express = require('express');
const { authenticate, authorize } = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const bookingController = require('./booking.controller');
const {
  bookingIdParamValidation,
  bookingReferenceParamValidation,
  availabilityValidation,
  createBookingValidation,
  listBookingsValidation,
  listHotelBookingsValidation,
  listAdminBookingsValidation,
  cancelBookingValidation,
  adminOverrideValidation,
} = require('./booking.validation');

const router = express.Router();

// Public availability check
router.get(
  '/availability',
  availabilityValidation,
  validateRequest,
  bookingController.checkAvailability
);

// Authenticated booking operations
router.use(authenticate);

router.get('/my', listBookingsValidation, validateRequest, bookingController.listMyBookings);
router.get('/history', listBookingsValidation, validateRequest, bookingController.listMyBookings);

router.get(
  '/admin/all',
  authorize('ADMIN'),
  listAdminBookingsValidation,
  validateRequest,
  bookingController.listAdminBookings
);

router.get(
  '/hotel/:hotelId',
  authorize('RECEPTIONIST', 'ADMIN'),
  listHotelBookingsValidation,
  validateRequest,
  bookingController.listHotelBookings
);

router.get(
  '/reference/:reference',
  bookingReferenceParamValidation,
  validateRequest,
  bookingController.getBookingByReference
);

router.post('/', createBookingValidation, validateRequest, bookingController.createBooking);

router.get('/:id', bookingIdParamValidation, validateRequest, bookingController.getBookingById);

router.get(
  '/:id/status',
  bookingIdParamValidation,
  validateRequest,
  bookingController.getBookingStatus
);

router.patch(
  '/:id/confirm',
  bookingIdParamValidation,
  validateRequest,
  bookingController.confirmBooking
);

router.patch(
  '/:id/cancel',
  cancelBookingValidation,
  validateRequest,
  bookingController.cancelBooking
);

router.patch(
  '/:id/admin-override',
  authorize('ADMIN'),
  adminOverrideValidation,
  validateRequest,
  bookingController.adminOverrideBooking
);

module.exports = router;
