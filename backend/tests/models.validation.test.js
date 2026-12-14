const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const User = require('../src/modules/users/user.model');
const Hotel = require('../src/modules/hotels/hotel.model');
const Room = require('../src/modules/rooms/room.model');
const Booking = require('../src/modules/bookings/booking.model');
const Payment = require('../src/modules/payments/payment.model');
const Review = require('../src/modules/reviews/review.model');
const { normalizeMongooseError } = require('../src/middleware/errorHandler');
const {
  normalizeToUTCMidnight,
  calculateNights,
  generateBookingReference,
  isValidObjectId,
  isValidImageUrl,
} = require('../src/utils/validators');

const oid = () => new mongoose.Types.ObjectId();

describe('User Model Schema Validation', () => {
  it('accepts a valid user with default CUSTOMER role and isActive', async () => {
    const user = new User({
      name: 'Aarav Mehta',
      email: 'AARAV@BLACKWOOD.COM',
      password: 'hashed_password_123',
      phone: '+91 9876543210',
    });
    await user.validate();
    assert.equal(user.email, 'aarav@blackwood.com');
    assert.equal(user.name, 'Aarav Mehta');
    assert.equal(user.role, 'CUSTOMER');
    assert.equal(user.isActive, true);
    assert.equal(User.schema.path('password').options.select, false);
  });

  it('rejects invalid email and invalid role', async () => {
    const user = new User({
      fullName: 'Test User',
      email: 'invalid-email',
      password: 'password123',
      role: 'superadmin',
    });
    await assert.rejects(() => user.validate(), (err) => {
      return Boolean(err.errors.email && err.errors.role);
    });
  });
});

describe('Hotel Model Schema Validation', () => {
  it('accepts a valid luxury hotel and trims amenities', async () => {
    const hotel = new Hotel({
      name: 'The Blackwood Palace',
      slug: 'the-blackwood-palace',
      description: 'An iconic heritage luxury retreat overlooking the Arabian Sea.',
      address: { street: '1 Marine Drive', city: 'Mumbai', country: 'India' },
      starRating: 5,
      amenities: [' Spa ', 'Infinity Pool', ''],
      images: ['https://cdn.blackwood.example/palace.jpg', '/images/lobby.webp'],
    });
    await hotel.validate();
    assert.deepEqual(hotel.amenities, ['Spa', 'Infinity Pool']);
    assert.equal(hotel.policies.checkInTime, '15:00');
    assert.equal(hotel.policies.cancellationHours, 24);
  });

  it('rejects non-integer starRating and insecure http image URLs', async () => {
    const hotel = new Hotel({
      name: 'Invalid Hotel',
      slug: 'invalid-hotel',
      description: 'Description that meets the minimum twenty character length.',
      address: { street: '10 Main St', city: 'London', country: 'UK' },
      starRating: 4.5,
      images: ['http://insecure.example/img.jpg'],
    });
    await assert.rejects(() => hotel.validate(), (err) => {
      return Boolean(err.errors.starRating && err.errors.images);
    });
  });
});

describe('Room Model Schema Validation', () => {
  it('accepts a valid DELUXE or PREMIUM room with bookingLockVersion defaulting to 0', async () => {
    const room = new Room({
      hotelId: oid(),
      roomNumber: 'pr-101',
      title: 'Premium Oceanfront Room',
      category: 'PREMIUM',
      description: 'Panoramic oceanfront residence with private balcony and butler service.',
      pricePerNight: 540,
      capacity: 3,
      bedConfiguration: '1 Super King Bed',
      sizeSqFt: 680,
    });
    await room.validate();
    assert.equal(room.roomNumber, 'PR-101');
    assert.equal(room.category, 'PREMIUM');
    assert.equal(room.capacity, 3);
    assert.equal(room.currency, 'USD');
    assert.equal(room.bookingLockVersion, 0);
  });

  it('rejects invalid room type and occupancy > 12', async () => {
    const room = new Room({
      hotelId: oid(),
      roomNumber: '101',
      title: 'Suite',
      type: 'cabin',
      description: 'Valid description.',
      pricePerNight: 200,
      maxOccupancy: 15,
      bedConfiguration: '1 Queen',
    });
    await assert.rejects(() => room.validate(), (err) => {
      return Boolean(err.errors.type && err.errors.maxOccupancy);
    });
  });
});

describe('Booking Model Schema & Concurrency Fields', () => {
  it('rejects checkOutDate <= checkInDate', async () => {
    const booking = new Booking({
      bookingReference: 'BW-20261212-1234ABCD',
      userId: oid(),
      hotelId: oid(),
      roomId: oid(),
      checkInDate: new Date('2026-12-20T00:00:00.000Z'),
      checkOutDate: new Date('2026-12-20T00:00:00.000Z'),
      nights: 1,
      guestsCount: 2,
      pricePerNightSnapshot: 500,
      totalAmount: 500,
    });
    await assert.rejects(() => booking.validate(), (err) => Boolean(err.errors.checkOutDate));
  });

  it('accepts a valid pending booking with idempotencyKey and expiresAt', async () => {
    const booking = new Booking({
      bookingReference: generateBookingReference(),
      idempotencyKey: 'idem-key-001',
      userId: oid(),
      hotelId: oid(),
      roomId: oid(),
      checkInDate: new Date('2026-12-20T00:00:00.000Z'),
      checkOutDate: new Date('2026-12-22T00:00:00.000Z'),
      nights: 2,
      guestsCount: 2,
      pricePerNightSnapshot: 500,
      taxAmount: 100,
      totalAmount: 1100,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });
    await booking.validate();
    assert.equal(booking.status, 'PENDING');
    assert.equal(booking.idempotencyKey, 'idem-key-001');
  });
});

describe('Payment & Review Models', () => {
  it('validates Payment enums and Review integer rating', async () => {
    const payment = new Payment({
      bookingId: oid(),
      userId: oid(),
      amount: 1100,
      method: 'card',
      idempotencyKey: 'pay-idem-001',
    });
    await payment.validate();
    assert.equal(payment.status, 'PENDING');

    const badReview = new Review({
      hotelId: oid(),
      userId: oid(),
      bookingId: oid(),
      rating: 4.2,
      comment: 'Wonderful stay with impeccable service.',
    });
    await assert.rejects(() => badReview.validate(), (err) => Boolean(err.errors.rating));
  });
});

describe('Schema Indexes & Validation Utilities', () => {
  it('defines all expected indexes on Booking and Payment schemas', () => {
    const bookingIndexes = Booking.schema.indexes().map(([fields]) => Object.keys(fields).join(','));
    assert.ok(bookingIndexes.includes('roomId,status,checkInDate,checkOutDate'));
    assert.ok(bookingIndexes.includes('userId,idempotencyKey'));
    assert.ok(bookingIndexes.includes('expiresAt'));

    const paymentIndexes = Payment.schema.indexes().map(([fields, opts]) => ({
      keys: Object.keys(fields).join(','),
      opts,
    }));
    const paidPartial = paymentIndexes.find(
      (i) =>
        i.keys === 'bookingId' &&
        i.opts?.unique &&
        i.opts?.partialFilterExpression?.status?.$in?.includes('PAID')
    );
    assert.ok(paidPartial);
  });

  it('normalizes dates, computes nights, generates booking refs, and maps Mongoose errors', () => {
    const d = normalizeToUTCMidnight('2026-12-20T18:30:00+05:30');
    assert.equal(d.toISOString(), '2026-12-20T00:00:00.000Z');
    assert.equal(calculateNights('2026-12-20', '2026-12-23'), 3);
    assert.equal(calculateNights('2026-12-20', '2026-12-20'), 0);
    assert.match(generateBookingReference(), /^BW-\d{8}-[A-F0-9]{8}$/);
    assert.equal(isValidObjectId(oid().toString()), true);
    assert.equal(isValidObjectId('not-an-id'), false);
    assert.equal(isValidImageUrl('https://example.com/a.jpg'), true);
    assert.equal(isValidImageUrl('http://example.com/a.jpg'), false);

    const dup = normalizeMongooseError({ code: 11000, keyPattern: { email: 1 } });
    assert.equal(dup.statusCode, 409);
  });
});
