export const formatCurrency = (amount, currency = 'USD') => {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return '—';
  }
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(Number(amount));
  } catch {
    return `${currency} ${Number(amount).toFixed(0)}`;
  }
};

export const formatDate = (dateInput) => {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
};

export const calculateNights = (checkIn, checkOut) => {
  if (!checkIn || !checkOut) return 0;
  const d1 = new Date(checkIn);
  const d2 = new Date(checkOut);
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 <= d1) {
    return 0;
  }
  return Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
};

export const getDefaultDateRange = () => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const checkout = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  return {
    checkIn: tomorrow.toISOString().slice(0, 10),
    checkOut: checkout.toISOString().slice(0, 10),
  };
};

export const extractErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  if (err?.response?.data?.errors?.length > 0) {
    return err.response.data.errors.map((e) => e.message).join(' · ');
  }
  return err?.response?.data?.message || err?.message || fallback;
};

export const getHotelImage = (images) =>
  images && images.length > 0
    ? images[0]
    : 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80';

export const getRoomImage = (images) =>
  images && images.length > 0
    ? images[0]
    : 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80';
