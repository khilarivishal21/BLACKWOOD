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

module.exports = {
  getOverview,
  listUsers,
  updateUserStatus,
  updateHotelStatus,
  listPayments,
  listReviews,
};
