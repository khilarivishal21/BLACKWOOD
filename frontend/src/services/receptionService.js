import api from './api';

export const getReceptionOverview = async () => {
  const res = await api.get('/reception/overview');
  return res.data.data;
};

export const getReceptionReservations = async (params = {}) => {
  const res = await api.get('/reception/reservations', { params });
  return res.data.data;
};

export const getReservationReceipt = async (bookingId) => {
  const res = await api.get(`/reception/reservations/${bookingId}/receipt`);
  return res.data.data.receipt;
};

export const assignRoomToReservation = async (bookingId, roomId) => {
  const res = await api.patch(`/reception/reservations/${bookingId}/assign-room`, { roomId });
  return res.data.data.booking;
};

export const checkInReservation = async (bookingId) => {
  const res = await api.patch(`/reception/reservations/${bookingId}/check-in`);
  return res.data.data.booking;
};

export const checkOutReservation = async (bookingId) => {
  const res = await api.patch(`/reception/reservations/${bookingId}/check-out`);
  return res.data.data.booking;
};

export const getReceptionCustomers = async (params = {}) => {
  const res = await api.get('/reception/customers', { params });
  return res.data.data;
};

export const registerCustomerAtDesk = async (payload) => {
  const res = await api.post('/reception/customers', payload);
  return res.data.data.customer;
};

export const createWalkInReservation = async (payload) => {
  const res = await api.post('/reception/walk-in', payload);
  return res.data.data.booking;
};

export const getOperationalRooms = async () => {
  const res = await api.get('/reception/rooms');
  return res.data.data.items;
};

export const updateOperationalRoomStatus = async (roomId, status) => {
  const res = await api.patch(`/reception/rooms/${roomId}/status`, { status });
  return res.data.data.room;
};

export const getDeskPayments = async (params = {}) => {
  const res = await api.get('/reception/payments', { params });
  return res.data.data;
};

export const recordOfflinePayment = async (payload) => {
  const res = await api.post('/reception/payments/offline', payload);
  return res.data.data;
};
