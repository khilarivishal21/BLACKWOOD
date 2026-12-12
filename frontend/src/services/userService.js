import api from './api';

export const getProfile = async () => {
  const res = await api.get('/users/me');
  return res.data.data.user;
};

export const updateProfile = async (payload) => {
  const res = await api.patch('/users/me', payload);
  return res.data.data.user;
};

export const changePassword = async (payload) => {
  const res = await api.patch('/users/me/password', payload);
  return res.data;
};
