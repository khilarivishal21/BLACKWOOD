const SUPPORTED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP'];

const USER_ROLES = ['USER', 'HOTEL_OWNER', 'ADMIN'];

const ROOM_TYPES = ['standard', 'deluxe', 'suite', 'penthouse', 'villa'];

const BOOKING_STATUSES = [
  'pending',
  'confirmed',
  'checked_in',
  'checked_out',
  'cancelled',
];

const ACTIVE_BOOKING_STATUSES = ['pending', 'confirmed', 'checked_in'];

const PAYMENT_METHODS = ['card', 'upi', 'netbanking', 'wallet', 'pay_at_hotel'];

const PAYMENT_STATUSES = [
  'pending',
  'authorized',
  'paid',
  'failed',
  'refunded',
  'partially_refunded',
];

module.exports = {
  SUPPORTED_CURRENCIES,
  USER_ROLES,
  ROOM_TYPES,
  BOOKING_STATUSES,
  ACTIVE_BOOKING_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
};
