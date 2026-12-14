const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { getRefreshCookieOptions } = require('../../utils/token');
const authService = require('./auth.service');

const register = asyncHandler(async (req, res) => {
  const { fullName, name, email, phone, password, role } = req.body;
  const result = await authService.register({
    fullName: fullName || name,
    email,
    phone,
    password,
    role,
  });

  res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());
  res.status(201).json(
    new ApiResponse(201, 'Registration successful', {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    })
  );
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.login({ email, password });

  res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());
  res.status(200).json(
    new ApiResponse(200, 'Login successful', {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    })
  );
});

const loginWithRole = (expectedRole) =>
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const result = await authService.login({ email, password, expectedRole });

    res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());
    res.status(200).json(
      new ApiResponse(200, `${expectedRole} login successful`, {
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      })
    );
  });

const refresh = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;
  const result = await authService.refresh(incomingToken);

  res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());
  res.status(200).json(
    new ApiResponse(200, 'Token refreshed', {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    })
  );
});

const logout = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.refreshToken || req.body?.refreshToken;
  await authService.logout(incomingToken);

  res.clearCookie('refreshToken', {
    ...getRefreshCookieOptions(),
    maxAge: undefined,
  });
  res.status(200).json(new ApiResponse(200, 'Logged out successfully'));
});

const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body.email);
  res.status(200).json(
    new ApiResponse(
      200,
      'If an account with that email exists, password reset instructions have been sent.'
    )
  );
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  await authService.resetPassword({ token, newPassword });

  res.clearCookie('refreshToken', {
    ...getRefreshCookieOptions(),
    maxAge: undefined,
  });
  res.status(200).json(new ApiResponse(200, 'Password has been reset successfully'));
});

module.exports = {
  register,
  login,
  loginWithRole,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
};
