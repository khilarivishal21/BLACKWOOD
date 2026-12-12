const express = require('express');
const {
  authenticate,
  optionalAuthenticate,
  authorize,
} = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const { uploadHotelImages } = require('../../middleware/upload.middleware');
const roomController = require('./room.controller');
const {
  hotelAndRoomParamValidation,
  createRoomValidation,
  updateRoomValidation,
  updateRoomStatusValidation,
  listRoomsValidation,
} = require('./room.validation');

const router = express.Router({ mergeParams: true });

// Public / owner-aware room listing for a hotel
router.get(
  '/',
  optionalAuthenticate,
  listRoomsValidation,
  validateRequest,
  roomController.listHotelRooms
);

// Create room (owning HOTEL_OWNER or ADMIN)
router.post(
  '/',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  createRoomValidation,
  validateRequest,
  roomController.createRoom
);

// Single room view
router.get(
  '/:roomId',
  optionalAuthenticate,
  hotelAndRoomParamValidation,
  validateRequest,
  roomController.getRoomById
);

// Update room details
router.patch(
  '/:roomId',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  updateRoomValidation,
  validateRequest,
  roomController.updateRoom
);

// Update room status (AVAILABLE | MAINTENANCE | INACTIVE)
router.patch(
  '/:roomId/status',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  updateRoomStatusValidation,
  validateRequest,
  roomController.updateRoomStatus
);

// Soft-deactivate room
router.delete(
  '/:roomId',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  hotelAndRoomParamValidation,
  validateRequest,
  roomController.deactivateRoom
);

// Room image upload & deletion
router.post(
  '/:roomId/images',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  hotelAndRoomParamValidation,
  validateRequest,
  uploadHotelImages,
  roomController.uploadImages
);

router.delete(
  '/:roomId/images',
  authenticate,
  authorize('HOTEL_OWNER', 'ADMIN'),
  hotelAndRoomParamValidation,
  validateRequest,
  roomController.deleteImage
);

module.exports = router;
