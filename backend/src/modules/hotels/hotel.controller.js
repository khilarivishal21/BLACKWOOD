const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const hotelService = require('./hotel.service');

const createHotel = asyncHandler(async (req, res) => {
  const hotel = await hotelService.createHotel(req.user.id, req.body);
  res
    .status(201)
    .json(new ApiResponse(201, 'Hotel registered and pending approval', { hotel }));
});

const listPublicHotels = asyncHandler(async (req, res) => {
  const result = await hotelService.listPublicHotels(req.query);
  res.status(200).json(new ApiResponse(200, 'Hotels fetched successfully', result));
});

const listOwnerHotels = asyncHandler(async (req, res) => {
  const hotels = await hotelService.listOwnerHotels(req.user.id);
  res.status(200).json(new ApiResponse(200, 'Owner hotels fetched successfully', { items: hotels }));
});

const listAdminHotels = asyncHandler(async (req, res) => {
  const result = await hotelService.listAdminHotels(req.query);
  res.status(200).json(new ApiResponse(200, 'All hotels fetched successfully', result));
});

const getHotelById = asyncHandler(async (req, res) => {
  const hotel = await hotelService.getHotelById(req.params.id, req.user || null);
  res.status(200).json(new ApiResponse(200, 'Hotel fetched successfully', { hotel }));
});

const updateHotel = asyncHandler(async (req, res) => {
  const hotel = await hotelService.updateHotel(req.params.id, req.user, req.body);
  res.status(200).json(new ApiResponse(200, 'Hotel updated successfully', { hotel }));
});

const deactivateHotel = asyncHandler(async (req, res) => {
  const hotel = await hotelService.deactivateHotel(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, 'Hotel deactivated successfully', { hotel }));
});

const reviewHotelApproval = asyncHandler(async (req, res) => {
  const hotel = await hotelService.reviewHotelApproval(req.params.id, req.user.id, req.body);
  res
    .status(200)
    .json(new ApiResponse(200, `Hotel ${hotel.approvalStatus.toLowerCase()}`, { hotel }));
});

const uploadImages = asyncHandler(async (req, res) => {
  const result = await hotelService.addHotelImages(req.params.id, req.user, req.files);
  res.status(200).json(new ApiResponse(200, 'Hotel images uploaded successfully', result));
});

const replaceImages = asyncHandler(async (req, res) => {
  const result = await hotelService.replaceHotelImages(req.params.id, req.user, req.files, {
    targetPublicId: req.body?.targetPublicId,
    targetUrl: req.body?.targetUrl,
  });
  res.status(200).json(new ApiResponse(200, 'Hotel images replaced successfully', result));
});

const deleteImage = asyncHandler(async (req, res) => {
  const result = await hotelService.deleteHotelImage(req.params.id, req.user, {
    publicId: req.body?.publicId || req.query?.publicId,
    url: req.body?.url || req.query?.url,
  });
  res.status(200).json(new ApiResponse(200, 'Hotel image deleted successfully', result));
});

module.exports = {
  createHotel,
  listPublicHotels,
  listOwnerHotels,
  listAdminHotels,
  getHotelById,
  updateHotel,
  deactivateHotel,
  reviewHotelApproval,
  uploadImages,
  replaceImages,
  deleteImage,
};
