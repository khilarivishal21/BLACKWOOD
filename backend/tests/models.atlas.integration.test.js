const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const { connectDB } = require('../src/config/db');
const User = require('../src/modules/users/user.model');
const Hotel = require('../src/modules/hotels/hotel.model');
const Room = require('../src/modules/rooms/room.model');
const Booking = require('../src/modules/bookings/booking.model');
const Payment = require('../src/modules/payments/payment.model');
const Review = require('../src/modules/reviews/review.model');
const { generateBookingReference } = require('../src/utils/validators');

describe('MongoDB Atlas Model Constraints & Transaction Integration', () => {
  const createdIds = {
    users: [],
    hotels: [],
    rooms: [],
    bookings: [],
    payments: [],
    reviews: [],
  };

  before(async () => {
    const conn = await connectDB();
    assert.equal(conn.connected, true, 'Must connect to MongoDB Atlas');
    assert.ok(conn.replicaSet && conn.replicaSet.nodes >= 3, 'Replica set must be available');
  });

  after(async () => {
    await Review.deleteMany({ _id: { $in: createdIds.reviews } });
    await Payment.deleteMany({ _id: { $in: createdIds.payments } });
    await Booking.deleteMany({ _id: { $in: createdIds.bookings } });
    await Room.deleteMany({ _id: { $in: createdIds.rooms } });
    await Hotel.deleteMany({ _id: { $in: createdIds.hotels } });
    await User.deleteMany({ _id: { $in: createdIds.users } });
    await mongoose.connection.close();
  });

  it('enforces relationships, unique constraints, atomic room lock, and transactions on Atlas', async () => {
    const suffix = Date.now();
    const user = await User.create({
      fullName: 'Integration Test Guest',
      email: `test.guest.${suffix}@blackwood.test`,
      password: 'hashed_test_password',
    });
    createdIds.users.push(user._id);

    const hotel = await Hotel.create({
      name: `Blackwood Test ${suffix}`,
      slug: `blackwood-test-${suffix}`,
      description: 'Temporary integration test hotel document for Phase 3 verification.',
      address: { street: '1 Test Way', city: 'Mumbai', country: 'India' },
      starRating: 5,
    });
    createdIds.hotels.push(hotel._id);

    const room = await Room.create({
      hotelId: hotel._id,
      roomNumber: 'T-101',
      title: 'Test Luxury Suite',
      type: 'suite',
      description: 'Integration test suite.',
      pricePerNight: 600,
      maxOccupancy: 2,
      bedConfiguration: '1 King Bed',
    });
    createdIds.rooms.push(room._id);

    // Duplicate roomNumber in same hotel must fail with E11000
    await assert.rejects(
      () =>
        Room.create({
          hotelId: hotel._id,
          roomNumber: 'T-101',
          title: 'Duplicate Suite',
          type: 'suite',
          description: 'Should fail.',
          pricePerNight: 600,
          maxOccupancy: 2,
          bedConfiguration: '1 King Bed',
        }),
      (err) => err.code === 11000
    );

    // Transaction: increment bookingLockVersion + create Booking + create Payment
    const session = await mongoose.startSession();
    let booking;
    let payment;
    try {
      await session.withTransaction(async () => {
        const lockedRoom = await Room.findOneAndUpdate(
          { _id: room._id, isActive: true },
          { $inc: { bookingLockVersion: 1 } },
          { session, new: true }
        );
        assert.equal(lockedRoom.bookingLockVersion, 1);

        [booking] = await Booking.create(
          [
            {
              bookingReference: generateBookingReference(),
              idempotencyKey: `idem-${suffix}`,
              userId: user._id,
              hotelId: hotel._id,
              roomId: room._id,
              checkInDate: new Date('2026-12-24T00:00:00.000Z'),
              checkOutDate: new Date('2026-12-26T00:00:00.000Z'),
              nights: 2,
              guestsCount: 2,
              pricePerNightSnapshot: 600,
              totalAmount: 1200,
              status: 'confirmed',
            },
          ],
          { session }
        );

        [payment] = await Payment.create(
          [
            {
              bookingId: booking._id,
              userId: user._id,
              amount: 1200,
              method: 'card',
              status: 'paid',
              transactionId: `txn-${suffix}`,
              idempotencyKey: `pay-idem-${suffix}`,
              paidAt: new Date(),
            },
          ],
          { session }
        );
      });
    } finally {
      await session.endSession();
    }

    createdIds.bookings.push(booking._id);
    createdIds.payments.push(payment._id);

    // Partial unique index must block a second 'paid' payment for the same booking
    await assert.rejects(
      () =>
        Payment.create({
          bookingId: booking._id,
          userId: user._id,
          amount: 1200,
          method: 'upi',
          status: 'paid',
          transactionId: `txn-dup-${suffix}`,
        }),
      (err) => err.code === 11000
    );

    const review = await Review.create({
      hotelId: hotel._id,
      userId: user._id,
      bookingId: booking._id,
      rating: 5,
      comment: 'Flawless transaction and schema verification.',
    });
    createdIds.reviews.push(review._id);

    // Populate check
    const populated = await Booking.findById(booking._id)
      .populate('userId', 'email')
      .populate('hotelId', 'slug')
      .populate('roomId', 'roomNumber bookingLockVersion');

    assert.equal(populated.userId.email, user.email);
    assert.equal(populated.hotelId.slug, hotel.slug);
    assert.equal(populated.roomId.bookingLockVersion, 1);
  });
});
