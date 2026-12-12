const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const roomService = require('./room.service');

const createRoom = asyncHandler(async (req, res) => {
  const room = await roomService.createRoom(req.params.hotelId, req.user, req.body);
  res.status(201).json(new ApiResponse(201, 'Room created successfully', { room }));
});

const listHotelRooms = asyncHandler(async (req, res) => {
  const result = await roomService.listHotelRooms(
    req.params.hotelId,
    req.query,
    req.user || null
  );
  res.status(200).json(new ApiResponse(200, 'Rooms fetched successfully', result));
});

const getRoomById = asyncHandler(async (req, res) => {
  const room = await roomService.getRoomById(
    req.params.hotelId,
    req.params.roomId,
    req.user || null
  );
  res.status(200).json(new ApiResponse(200, 'Room fetched successfully', { room }));
});

const updateRoom = asyncHandler(async (req, res) => {
  const room = await roomService.updateRoom(
    req.params.hotelId,
    req.params.roomId,
    req.user,
    req.body
  );
  res.status(200).json(new ApiResponse(200, 'Room updated successfully', { room }));
});

const updateRoomStatus = asyncHandler(async (req, res) => {
  const room = await roomService.updateRoomStatus(
    req.params.hotelId,
    req.params.roomId,
    req.user,
    req.body.status
  );
  res.status(200).json(new ApiResponse(200, 'Room status updated successfully', { room }));
});

const deactivateRoom = asyncHandler(async (req, res) => {
  const room = await roomService.deactivateRoom(
    req.params.hotelId,
    req.params.roomId,
    req.user
  );
  res.status(200).json(new ApiResponse(200, 'Room deactivated successfully', { room }));
});

const uploadImages = asyncHandler(async (req, res) => {
  const result = await roomService.addRoomImages(
    req.params.hotelId,
    req.params.roomId,
    req.user,
    req.files
  );
  res.status(200).json(new ApiResponse(200, 'Room images uploaded successfully', result));
});

const deleteImage = asyncHandler(async (req, res) => {
  const result = await roomService.deleteRoomImage(
    req.params.hotelId,
    req.params.roomId,
    req.user,
    {
      publicId: req.body?.publicId || req.query?.publicId,
      url: req.body?.url || req.query?.url,
    }
  );
  res.status(200).json(new ApiResponse(200, 'Room image deleted successfully', result));
});

module.exports = {
  createRoom,
  listHotelRooms,
  getRoomById,
  updateRoom,
  updateRoomStatus,
  deactivateRoom,
  uploadImages,
  deleteImage,
};
