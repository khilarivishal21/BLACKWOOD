const express = require('express');
const {
  authenticate,
  optionalAuthenticate,
  authorize,
} = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const { uploadHotelImages } = require('../../middleware/upload.middleware');
const hotelController = require('./hotel.controller');
const {
  hotelIdParamValidation,
  createHotelValidation,
  updateHotelValidation,
  approvalValidation,
  listHotelsValidation,
} = require('./hotel.validation');

const router = express.Router();

// Public discovery (APPROVED + active only)
router.get('/', listHotelsValidation, validateRequest, hotelController.listPublicHotels);

// Owner & Admin management listing routes (must precede /:id)
router.get('/owner/me', authenticate, authorize('HOTEL_OWNER'), hotelController.listOwnerHotels);
router.get('/admin/all', authenticate, authorize('ADMIN'), hotelController.listAdminHotels);

// Hotel registration (HOTEL_OWNER only)
router.post(
  '/',
  authenticate,
  authorize('HOTEL_OWNER'),
  createHotelValidation,
  validateRequest,
  hotelController.createHotel
);

// Single hotel view (public if approved & active; owner/admin otherwise)
router.get(
  '/:id',
  optionalAuthenticate,
  hotelIdParamValidation,
  validateRequest,
  hotelController.getHotelById
);

// Update & Deactivate (owning HOTEL_OWNER or ADMIN)
router.patch(
  '/:id',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  updateHotelValidation,
  validateRequest,
  hotelController.updateHotel
);

router.delete(
  '/:id',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  hotelIdParamValidation,
  validateRequest,
  hotelController.deactivateHotel
);

// Admin approval workflow
router.patch(
  '/:id/approval',
  authenticate,
  authorize('ADMIN'),
  approvalValidation,
  validateRequest,
  hotelController.reviewHotelApproval
);

// Image upload, replacement & deletion (owning HOTEL_OWNER or ADMIN)
router.post(
  '/:id/images',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  hotelIdParamValidation,
  validateRequest,
  uploadHotelImages,
  hotelController.uploadImages
);

router.put(
  '/:id/images',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  hotelIdParamValidation,
  validateRequest,
  uploadHotelImages,
  hotelController.replaceImages
);

router.delete(
  '/:id/images',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  hotelIdParamValidation,
  validateRequest,
  hotelController.deleteImage
);

module.exports = router;
