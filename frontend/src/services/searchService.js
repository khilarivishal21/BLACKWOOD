import api from './api';

export const searchHotels = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const res = await api.get('/search/hotels', { params: cleanParams });
  return res.data.data;
};

export const getSearchHotelDetails = async (hotelId, params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const res = await api.get(`/search/hotels/${hotelId}`, { params: cleanParams });
  return res.data.data;
};

export const checkHotelAvailability = async (params) => {
  const res = await api.get('/search/availability', { params });
  return res.data.data;
};

export const getSearchFilters = async () => {
  const res = await api.get('/search/filters');
  return res.data.data;
};

export const getPopularDestinations = async () => {
  const res = await api.get('/search/popular-destinations');
  return res.data.data.items;
};

export const getSearchSuggestions = async (q) => {
  const res = await api.get('/search/suggestions', { params: { q } });
  return res.data.data;
};
