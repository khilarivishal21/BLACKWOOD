const crypto = require('crypto');
const mongoose = require('mongoose');

/**
 * Normalizes a Date or ISO date string to UTC midnight (00:00:00.000Z).
 */
const normalizeToUTCMidnight = (dateInput) => {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

/**
 * Computes whole nights between two UTC-normalized dates.
 */
const calculateNights = (checkInInput, checkOutInput) => {
  const checkIn = normalizeToUTCMidnight(checkInInput);
  const checkOut = normalizeToUTCMidnight(checkOutInput);
  if (!checkIn || !checkOut || checkOut <= checkIn) {
    return 0;
  }
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  return Math.round((checkOut.getTime() - checkIn.getTime()) / MS_PER_DAY);
};

/**
 * Generates a cryptographically random booking reference: BW-YYYYMMDD-<8-HEX>.
 */
const generateBookingReference = (date = new Date()) => {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `BW-${yyyy}${mm}${dd}-${suffix}`;
};

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const isValidImageUrl = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return /^https:\/\/.+/i.test(trimmed) || /^\/[^\s]+$/.test(trimmed);
};

module.exports = {
  normalizeToUTCMidnight,
  normalizeUtcDate: normalizeToUTCMidnight,
  calculateNights,
  generateBookingReference,
  isValidObjectId,
  isValidImageUrl,
};
