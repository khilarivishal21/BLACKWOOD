const express = require('express');
const { authenticate } = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const bookingController = require('./booking.controller');
const {
  bookingIdParamValidation,
  bookingReferenceParamValidation,
  availabilityValidation,
  createBookingValidation,
  listMyBookingsValidation,
  cancelBookingValidation,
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

router.get(
  '/my',
  listMyBookingsValidation,
  validateRequest,
  bookingController.listMyBookings
);

router.get(
  '/reference/:reference',
  bookingReferenceParamValidation,
  validateRequest,
  bookingController.getBookingByReference
);

router.post(
  '/',
  createBookingValidation,
  validateRequest,
  bookingController.createBooking
);

router.get(
  '/:id',
  bookingIdParamValidation,
  validateRequest,
  bookingController.getBookingById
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

module.exports = router;
