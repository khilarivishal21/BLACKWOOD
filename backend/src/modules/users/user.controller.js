const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { getRefreshCookieOptions } = require('../../utils/token');
const userService = require('./user.service');

const getProfile = asyncHandler(async (req, res) => {
  const user = await userService.getProfile(req.user.id);
  res.status(200).json(new ApiResponse(200, 'Profile fetched successfully', { user }));
});

const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, phone } = req.body;
  const user = await userService.updateProfile(req.user.id, { fullName, phone });
  res.status(200).json(new ApiResponse(200, 'Profile updated successfully', { user }));
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  await userService.changePassword(req.user.id, { currentPassword, newPassword });

  res.clearCookie('refreshToken', {
    ...getRefreshCookieOptions(),
    maxAge: undefined,
  });
  res.status(200).json(new ApiResponse(200, 'Password changed successfully. Please log in again.'));
});

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
};
