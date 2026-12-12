import api from './api';

export const checkRoomAvailability = async (params) => {
  const res = await api.get('/bookings/availability', { params });
  return res.data.data;
};

export const createBooking = async (payload, idempotencyKey) => {
  const res = await api.post('/bookings', payload, {
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
  });
  return res.data.data;
};

export const getBookingHistory = async (params = {}) => {
  const res = await api.get('/bookings/history', { params });
  return res.data.data;
};

export const getBookingById = async (id) => {
  const res = await api.get(`/bookings/${id}`);
  return res.data.data.booking;
};

export const confirmBooking = async (id) => {
  const res = await api.patch(`/bookings/${id}/confirm`);
  return res.data.data.booking;
};

export const cancelBooking = async (id, reason) => {
  const res = await api.patch(`/bookings/${id}/cancel`, { reason });
  return res.data.data.booking;
};
