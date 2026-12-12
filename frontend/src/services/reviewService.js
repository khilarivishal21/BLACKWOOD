import api from './api';

export const getHotelReviews = async (hotelId, params = {}) => {
  const res = await api.get(`/reviews/hotel/${hotelId}`, { params });
  return res.data.data;
};

export const getHotelRatingSummary = async (hotelId) => {
  const res = await api.get(`/reviews/hotel/${hotelId}/summary`);
  return res.data.data;
};

export const getMyReviews = async (params = {}) => {
  const res = await api.get('/reviews/my-reviews', { params });
  return res.data.data;
};

export const createReview = async (payload) => {
  const res = await api.post('/reviews', payload);
  return res.data.data.review;
};

export const updateReview = async (id, payload) => {
  const res = await api.patch(`/reviews/${id}`, payload);
  return res.data.data.review;
};

export const deleteReview = async (id) => {
  const res = await api.delete(`/reviews/${id}`);
  return res.data.data;
};
