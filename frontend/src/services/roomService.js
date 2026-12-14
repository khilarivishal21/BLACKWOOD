import api from './api';

export const getRooms = async (params = {}) => {
  const res = await api.get('/rooms', { params });
  return res.data.data;
};

export const getRoomById = async (roomId) => {
  const res = await api.get(`/rooms/${roomId}`);
  return res.data.data.room;
};
