const SUPPORTED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP'];

const USER_ROLES = ['USER', 'HOTEL_OWNER', 'ADMIN'];

const HOTEL_CATEGORIES = [
  'LUXURY',
  'BOUTIQUE',
  'RESORT',
  'HERITAGE',
  'BUSINESS',
  'VILLA',
];

const HOTEL_APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];

const REVIEW_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];

const ROOM_TYPES = [
  'STANDARD',
  'DELUXE',
  'SUITE',
  'EXECUTIVE',
  'standard',
  'deluxe',
  'suite',
  'penthouse',
  'villa',
];

const ROOM_STATUSES = ['AVAILABLE', 'MAINTENANCE', 'INACTIVE'];

const BOOKING_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'CANCELLED',
  'EXPIRED',
  'CHECKED_IN',
  'CHECKED_OUT',
  'pending',
  'confirmed',
  'checked_in',
  'checked_out',
  'cancelled',
];

const ACTIVE_BOOKING_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'CHECKED_IN',
  'pending',
  'confirmed',
  'checked_in',
];

const PAYMENT_METHODS = ['card', 'upi', 'netbanking', 'wallet', 'pay_at_hotel'];

const PAYMENT_STATUSES = [
  'PENDING',
  'PROCESSING',
  'PAID',
  'FAILED',
  'REFUND_PENDING',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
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
  HOTEL_CATEGORIES,
  HOTEL_APPROVAL_STATUSES,
  REVIEW_STATUSES,
  ROOM_TYPES,
  ROOM_STATUSES,
  BOOKING_STATUSES,
  ACTIVE_BOOKING_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
};
