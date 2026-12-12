import api from './api';

export const getAdminOverview = async () => {
  const res = await api.get('/admin/overview');
  return res.data.data;
};

export const getAdminUsers = async (params = {}) => {
  const res = await api.get('/admin/users', { params });
  return res.data.data;
};

export const updateAdminUserStatus = async (userId, isActive) => {
  const res = await api.patch(`/admin/users/${userId}/status`, { isActive });
  return res.data.data.user;
};

export const getAdminHotels = async (params = {}) => {
  const res = await api.get('/hotels/admin/all', { params });
  return res.data.data;
};

export const reviewHotelApproval = async (hotelId, status, rejectionReason) => {
  const res = await api.patch(`/hotels/${hotelId}/approval`, {
    status,
    ...(rejectionReason ? { rejectionReason } : {}),
  });
  return res.data.data.hotel;
};

export const updateAdminHotelStatus = async (hotelId, isActive) => {
  const res = await api.patch(`/admin/hotels/${hotelId}/status`, { isActive });
  return res.data.data.hotel;
};

export const getAdminBookings = async (params = {}) => {
  const res = await api.get('/bookings/admin/all', { params });
  return res.data.data;
};

export const adminOverrideBooking = async (bookingId, status, reason) => {
  const res = await api.patch(`/bookings/${bookingId}/admin-override`, { status, reason });
  return res.data.data.booking;
};

export const getAdminPayments = async (params = {}) => {
  const res = await api.get('/admin/payments', { params });
  return res.data.data;
};

export const initiateAdminRefund = async (paymentId, payload) => {
  const res = await api.post(`/payments/${paymentId}/refund`, payload);
  return res.data.data.payment;
};

export const getAdminReviews = async (params = {}) => {
  const res = await api.get('/admin/reviews', { params });
  return res.data.data;
};

export const moderateAdminReview = async (reviewId, status, reason) => {
  const res = await api.patch(`/reviews/admin/${reviewId}/moderate`, {
    status,
    ...(reason ? { reason } : {}),
  });
  return res.data.data;
};

export const deleteAdminReview = async (reviewId) => {
  const res = await api.delete(`/reviews/${reviewId}`);
  return res.data.data;
};
