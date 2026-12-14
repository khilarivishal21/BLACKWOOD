const SUPPORTED_CURRENCIES = ['USD', 'INR', 'EUR', 'GBP'];

const USER_ROLES = ['CUSTOMER', 'RECEPTIONIST', 'ADMIN'];
const DEFAULT_USER_ROLE = 'CUSTOMER';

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

const ROOM_CATEGORIES = ['DELUXE', 'PREMIUM'];
const ROOM_TYPES = ROOM_CATEGORIES;

const ROOM_STATUSES = ['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE', 'INACTIVE'];

const BOOKING_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'CANCELLED',
  'COMPLETED',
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
  DEFAULT_USER_ROLE,
  HOTEL_CATEGORIES,
  HOTEL_APPROVAL_STATUSES,
  REVIEW_STATUSES,
  ROOM_CATEGORIES,
  ROOM_TYPES,
  ROOM_STATUSES,
  BOOKING_STATUSES,
  ACTIVE_BOOKING_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
};
