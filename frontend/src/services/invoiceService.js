import api from './api';

export const getInvoiceByBookingId = async (bookingId) => {
  const res = await api.get(`/invoices/booking/${bookingId}`);
  return res.data.data.invoice;
};

export const listInvoices = async (params = {}) => {
  const res = await api.get('/invoices', { params });
  return res.data.data;
};

export const downloadInvoicePdf = async (invoiceId, invoiceNumber) => {
  const res = await api.get(`/invoices/${invoiceId}/pdf`, {
    responseType: 'blob',
  });
  const blob = new Blob([res.data], { type: 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${invoiceNumber || 'BLACKWOOD-Invoice'}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
