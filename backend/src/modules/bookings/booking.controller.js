const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const bookingService = require('./booking.service');

const checkAvailability = asyncHandler(async (req, res) => {
  const result = await bookingService.checkAvailability(req.query);
  res.status(200).json(new ApiResponse(200, 'Room availability checked', result));
});

const createBooking = asyncHandler(async (req, res) => {
  const idempotencyKey = req.get('Idempotency-Key');
  const { booking, replayed } = await bookingService.createBooking(
    req.user,
    req.body,
    idempotencyKey
  );

  const statusCode = replayed ? 200 : 201;
  const message = replayed
    ? 'Existing booking returned for idempotency key'
    : 'Booking created with 15-minute payment hold';

  res.status(statusCode).json(new ApiResponse(statusCode, message, { booking, replayed }));
});

const listMyBookings = asyncHandler(async (req, res) => {
  const result = await bookingService.listUserBookings(req.user.id, req.query);
  res.status(200).json(new ApiResponse(200, 'Bookings fetched successfully', result));
});

const listHotelBookings = asyncHandler(async (req, res) => {
  const result = await bookingService.listHotelBookings(
    req.params.hotelId,
    req.user,
    req.query
  );
  res.status(200).json(new ApiResponse(200, 'Hotel bookings fetched successfully', result));
});

const listAdminBookings = asyncHandler(async (req, res) => {
  const result = await bookingService.listAdminBookings(req.query);
  res.status(200).json(new ApiResponse(200, 'All bookings fetched successfully', result));
});

const getBookingById = asyncHandler(async (req, res) => {
  const booking = await bookingService.getBookingById(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, 'Booking fetched successfully', { booking }));
});

const getBookingByReference = asyncHandler(async (req, res) => {
  const booking = await bookingService.getBookingByReference(req.params.reference, req.user);
  res.status(200).json(new ApiResponse(200, 'Booking fetched successfully', { booking }));
});

const getBookingStatus = asyncHandler(async (req, res) => {
  const statusInfo = await bookingService.getBookingStatus(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, 'Booking status fetched successfully', statusInfo));
});

const confirmBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.confirmBooking(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, 'Booking confirmed successfully', { booking }));
});

const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.cancelBooking(
    req.params.id,
    req.user,
    req.body?.reason
  );
  res.status(200).json(new ApiResponse(200, 'Booking cancelled successfully', { booking }));
});

const adminOverrideBooking = asyncHandler(async (req, res) => {
  const booking = await bookingService.adminOverrideBooking(req.params.id, req.user, req.body);
  res.status(200).json(new ApiResponse(200, 'Booking status overridden with audit log', { booking }));
});

module.exports = {
  checkAvailability,
  createBooking,
  listMyBookings,
  listHotelBookings,
  listAdminBookings,
  getBookingById,
  getBookingByReference,
  getBookingStatus,
  confirmBooking,
  cancelBooking,
  adminOverrideBooking,
};
