import api from './api';

export const getMyPayments = async (params = {}) => {
  const res = await api.get('/payments/my-payments', { params });
  return res.data.data;
};

export const createPaymentOrder = async (payload, idempotencyKey) => {
  const res = await api.post('/payments/create-order', payload, {
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
  });
  return res.data.data;
};

export const verifyRazorpayPayment = async (payload) => {
  const res = await api.post('/payments/verify', payload);
  return res.data.data;
};
