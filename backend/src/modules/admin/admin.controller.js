const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const adminService = require('./admin.service');

const getOverview = asyncHandler(async (_req, res) => {
  const data = await adminService.getOverviewAndAnalytics();
  res.status(200).json(new ApiResponse(200, 'Admin overview fetched successfully', data));
});

const listUsers = asyncHandler(async (req, res) => {
  const data = await adminService.listUsers(req.query);
  res.status(200).json(new ApiResponse(200, 'Users fetched successfully', data));
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await adminService.updateUserStatus(
    req.params.id,
    req.user.id,
    req.body.isActive
  );
  res.status(200).json(new ApiResponse(200, 'User status updated', { user }));
});

const updateHotelStatus = asyncHandler(async (req, res) => {
  const hotel = await adminService.updateHotelStatus(req.params.id, req.body.isActive);
  res.status(200).json(new ApiResponse(200, 'Hotel activation status updated', { hotel }));
});

const listPayments = asyncHandler(async (req, res) => {
  const data = await adminService.listPayments(req.query);
  res.status(200).json(new ApiResponse(200, 'Platform payments fetched successfully', data));
});

const listReviews = asyncHandler(async (req, res) => {
  const data = await adminService.listReviews(req.query);
  res.status(200).json(new ApiResponse(200, 'Platform reviews fetched successfully', data));
});

const getSettings = asyncHandler(async (_req, res) => {
  const settings = await adminService.getPlatformSettings();
  res.status(200).json(new ApiResponse(200, 'Platform settings fetched', { settings }));
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await adminService.updatePlatformSettings(req.user.id, req.body);
  res.status(200).json(new ApiResponse(200, 'Platform settings updated', { settings }));
});

const createReceptionist = asyncHandler(async (req, res) => {
  const receptionist = await adminService.createReceptionist(req.body);
  res
    .status(201)
    .json(new ApiResponse(201, 'Receptionist account created successfully', { receptionist }));
});

const updateReceptionist = asyncHandler(async (req, res) => {
  const receptionist = await adminService.updateReceptionist(req.params.id, req.body);
  res.status(200).json(new ApiResponse(200, 'Receptionist account updated', { receptionist }));
});

const listRooms = asyncHandler(async (_req, res) => {
  const items = await adminService.listAllRooms();
  res.status(200).json(new ApiResponse(200, 'Rooms fetched successfully', { items }));
});

const createRoom = asyncHandler(async (req, res) => {
  const room = await adminService.createAdminRoom(req.body);
  res.status(201).json(new ApiResponse(201, 'Room created successfully', { room }));
});

const updateRoom = asyncHandler(async (req, res) => {
  const room = await adminService.updateAdminRoom(req.params.id, req.body);
  res.status(200).json(new ApiResponse(200, 'Room updated successfully', { room }));
});

const deleteRoom = asyncHandler(async (req, res) => {
  const result = await adminService.deleteAdminRoom(req.params.id);
  res.status(200).json(new ApiResponse(200, 'Room deleted successfully', result));
});

module.exports = {
  getOverview,
  listUsers,
  updateUserStatus,
  updateHotelStatus,
  listPayments,
  listReviews,
  getSettings,
  updateSettings,
  createReceptionist,
  updateReceptionist,
  listRooms,
  createRoom,
  updateRoom,
  deleteRoom,
};
