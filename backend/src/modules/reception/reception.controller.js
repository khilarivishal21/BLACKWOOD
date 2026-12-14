const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const receptionService = require('./reception.service');

const getOverview = asyncHandler(async (_req, res) => {
  const data = await receptionService.getOverview();
  res.status(200).json(new ApiResponse(200, 'Reception overview fetched', data));
});

const listReservations = asyncHandler(async (req, res) => {
  const data = await receptionService.listReservations(req.query);
  res.status(200).json(new ApiResponse(200, 'Reservations fetched', data));
});

const listCustomers = asyncHandler(async (req, res) => {
  const data = await receptionService.listCustomers(req.query);
  res.status(200).json(new ApiResponse(200, 'Customers fetched', data));
});

const registerCustomer = asyncHandler(async (req, res) => {
  const customer = await receptionService.registerCustomer(req.body);
  res.status(201).json(new ApiResponse(201, 'Customer registered', { customer }));
});

const createWalkInBooking = asyncHandler(async (req, res) => {
  const booking = await receptionService.createWalkInBooking(req.user, req.body);
  res.status(201).json(new ApiResponse(201, 'Walk-in reservation created', { booking }));
});

const assignRoom = asyncHandler(async (req, res) => {
  const booking = await receptionService.assignRoom(req.user, req.params.id, req.body.roomId);
  res.status(200).json(new ApiResponse(200, 'Room assigned to reservation', { booking }));
});

const checkInGuest = asyncHandler(async (req, res) => {
  const booking = await receptionService.checkInGuest(req.user, req.params.id);
  res.status(200).json(new ApiResponse(200, 'Guest checked in successfully', { booking }));
});

const checkOutGuest = asyncHandler(async (req, res) => {
  const booking = await receptionService.checkOutGuest(req.user, req.params.id);
  res.status(200).json(new ApiResponse(200, 'Guest checked out successfully', { booking }));
});

const listRooms = asyncHandler(async (_req, res) => {
  const items = await receptionService.listOperationalRooms();
  res.status(200).json(new ApiResponse(200, 'Operational rooms fetched', { items }));
});

const updateRoomStatus = asyncHandler(async (req, res) => {
  const room = await receptionService.updateOperationalRoomStatus(
    req.params.roomId,
    req.body.status
  );
  res.status(200).json(new ApiResponse(200, 'Room status updated', { room }));
});

const listPayments = asyncHandler(async (req, res) => {
  const data = await receptionService.listDeskPayments(req.query);
  res.status(200).json(new ApiResponse(200, 'Desk payments fetched', data));
});

const recordOfflinePayment = asyncHandler(async (req, res) => {
  const data = await receptionService.recordOfflinePayment(req.user, req.body);
  res.status(201).json(new ApiResponse(201, 'Offline payment recorded', data));
});

const getReceipt = asyncHandler(async (req, res) => {
  const receipt = await receptionService.getReceipt(req.params.id);
  res.status(200).json(new ApiResponse(200, 'Booking receipt generated', { receipt }));
});

module.exports = {
  getOverview,
  listReservations,
  listCustomers,
  registerCustomer,
  createWalkInBooking,
  assignRoom,
  checkInGuest,
  checkOutGuest,
  listRooms,
  updateRoomStatus,
  listPayments,
  recordOfflinePayment,
  getReceipt,
};
