import api from './api';

export const registerUser = async (payload) => {
  const res = await api.post('/auth/register', payload);
  return res.data.data;
};

export const loginUser = async (payload) => {
  const res = await api.post('/auth/login', payload);
  return res.data.data;
};

export const logoutUser = async () => {
  const res = await api.post('/auth/logout');
  return res.data;
};

export const refreshSession = async () => {
  const res = await api.post('/auth/refresh');
  return res.data.data;
};

export const forgotPassword = async (email) => {
  const res = await api.post('/auth/forgot-password', { email });
  return res.data;
};

export const resetPassword = async (payload) => {
  const res = await api.post('/auth/reset-password', payload);
  return res.data;
};
