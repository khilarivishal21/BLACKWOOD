const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const { connectDB } = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/modules/users/user.model');
const Hotel = require('../src/modules/hotels/hotel.model');
const Room = require('../src/modules/rooms/room.model');
const Booking = require('../src/modules/bookings/booking.model');
const Payment = require('../src/modules/payments/payment.model');
const authService = require('../src/modules/auth/auth.service');
const bookingService = require('../src/modules/bookings/booking.service');

const futureDateISO = (daysFromNow) => {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

describe('Phase 6: Booking Engine, Availability, Concurrency & Idempotency', () => {
  let server;
  let baseUrl;
  let user1Token;
  let user2Token;
  let hotelId;
  let roomId;
  let inactiveRoomId;
  const createdEmails = [];

  before(async () => {
    const conn = await connectDB();
    assert.equal(conn.connected, true);

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
        resolve();
      });
    });

    const tag = Date.now();
    const u1 = `bk.user1.${tag}@blackwood.test`;
    const u2 = `bk.user2.${tag}@blackwood.test`;
    const o1 = `bk.owner.${tag}@blackwood.test`;
    createdEmails.push(u1, u2, o1);

    const [, , owner] = await User.create([
      { fullName: 'Guest One', email: u1, password: 'Password123', role: 'USER' },
      { fullName: 'Guest Two', email: u2, password: 'Password123', role: 'USER' },
      { fullName: 'Hotel Owner', email: o1, password: 'Password123', role: 'HOTEL_OWNER' },
    ]);

    user1Token = (await authService.login({ email: u1, password: 'Password123' })).accessToken;
    user2Token = (await authService.login({ email: u2, password: 'Password123' })).accessToken;

    const hotel = await Hotel.create({
      ownerId: owner._id,
      name: `Blackwood Booking Palace ${tag}`,
      slug: `blackwood-booking-palace-${tag}`,
      description: 'Luxury heritage hotel for Phase 6 booking engine verification.',
      address: { street: '1 Palace Rd', city: 'Jaipur', country: 'India' },
      starRating: 5,
      approvalStatus: 'APPROVED',
      isActive: true,
    });
    hotelId = hotel._id.toString();

    const [activeRoom, disabledRoom] = await Room.create([
      {
        hotelId: hotel._id,
        roomNumber: 'SUITE-101',
        title: 'Royal Courtyard Suite',
        type: 'suite',
        description: 'Spacious luxury suite with private terrace.',
        pricePerNight: 500,
        currency: 'USD',
        maxOccupancy: 3,
        bedConfiguration: '1 King Bed',
        isActive: true,
      },
      {
        hotelId: hotel._id,
        roomNumber: 'SUITE-102',
        title: 'Maintenance Suite',
        type: 'suite',
        description: 'Inactive suite.',
        pricePerNight: 400,
        currency: 'USD',
        maxOccupancy: 2,
        bedConfiguration: '1 King Bed',
        isActive: false,
      },
    ]);

    roomId = activeRoom._id.toString();
    inactiveRoomId = disabledRoom._id.toString();
  });

  after(async () => {
    if (hotelId) {
      await Payment.deleteMany({ userId: { $in: await User.find({ email: { $in: createdEmails } }).distinct('_id') } });
      await Booking.deleteMany({ hotelId });
      await Room.deleteMany({ hotelId });
      await Hotel.deleteOne({ _id: hotelId });
    }
    if (createdEmails.length > 0) {
      await User.deleteMany({ email: { $in: createdEmails } });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close();
  });

  const apiFetch = async (urlPath, { method = 'GET', body, token, headers = {} } = {}) => {
    const reqHeaders = { 'Content-Type': 'application/json', ...headers };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;

    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  };

  it('creates booking, enforces half-open intervals, same-day turnover, and idempotency', async () => {
    const d1 = futureDateISO(10);
    const d2 = futureDateISO(12); // 2 nights: [d1, d2)
    const d3 = futureDateISO(14); // 2 nights: [d2, d3) — same-day checkout/check-in!

    // Availability check before booking
    const availBefore = await apiFetch(
      `/bookings/availability?roomId=${roomId}&checkInDate=${d1}&checkOutDate=${d2}`
    );
    assert.equal(availBefore.status, 200);
    assert.equal(availBefore.data.data.available, true);
    assert.equal(availBefore.data.data.nights, 2);
    assert.equal(availBefore.data.data.totalAmount, 1120); // 1000 + 12% tax

    // Unavailable / inactive room check
    const inactiveRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: { hotelId, roomId: inactiveRoomId, checkInDate: d1, checkOutDate: d2, guestsCount: 1 },
    });
    assert.equal(inactiveRes.status, 404);

    // Create booking with Idempotency-Key
    const idemKey = `idem-${Date.now()}`;
    const createRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      headers: { 'Idempotency-Key': idemKey },
      body: {
        hotelId,
        roomId,
        checkInDate: d1,
        checkOutDate: d2,
        guestsCount: 2,
        guestDetails: { fullName: 'Guest One', phone: '+91 9876543210' },
        specialRequests: 'Late evening arrival',
      },
    });
    assert.equal(createRes.status, 201);
    const booking = createRes.data.data.booking;
    assert.equal(booking.status, 'pending');
    assert.equal(booking.nights, 2);
    assert.equal(booking.totalAmount, 1120);
    assert.ok(booking.expiresAt);
    assert.match(booking.bookingReference, /^BW-\d{8}-[A-F0-9]{8}$/);

    // Repeated request with same Idempotency-Key returns original booking
    const replayRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      headers: { 'Idempotency-Key': idemKey },
      body: {
        hotelId,
        roomId,
        checkInDate: d1,
        checkOutDate: d2,
        guestsCount: 2,
      },
    });
    assert.equal(replayRes.status, 200);
    assert.equal(replayRes.data.data.replayed, true);
    assert.equal(replayRes.data.data.booking.id, booking.id);

    // Overlapping date range must fail with 409
    const overlapRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user2Token,
      body: {
        hotelId,
        roomId,
        checkInDate: futureDateISO(11),
        checkOutDate: futureDateISO(13),
        guestsCount: 1,
      },
    });
    assert.equal(overlapRes.status, 409);

    // Same-day checkout (d2) -> check-in (d2) must SUCCEED
    const sameDayRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user2Token,
      body: {
        hotelId,
        roomId,
        checkInDate: d2,
        checkOutDate: d3,
        guestsCount: 2,
      },
    });
    assert.equal(sameDayRes.status, 201);

    // Lookup by ID, Reference, and My Bookings
    const byId = await apiFetch(`/bookings/${booking.id}`, { token: user1Token });
    assert.equal(byId.status, 200);

    const byRef = await apiFetch(`/bookings/reference/${booking.bookingReference}`, {
      token: user1Token,
    });
    assert.equal(byRef.status, 200);

    const myList = await apiFetch('/bookings/my', { token: user1Token });
    assert.equal(myList.status, 200);
    assert.ok(myList.data.data.items.some((b) => b.id === booking.id));

    // Unauthorized access by user2
    const unauthGet = await apiFetch(`/bookings/${booking.id}`, { token: user2Token });
    assert.equal(unauthGet.status, 403);
  });

  it('prevents double booking under 5 simultaneous concurrent requests for the same dates', async () => {
    const cIn = futureDateISO(30);
    const cOut = futureDateISO(32);

    const attempts = Array.from({ length: 5 }, (_, idx) =>
      apiFetch('/bookings', {
        method: 'POST',
        token: idx % 2 === 0 ? user1Token : user2Token,
        body: {
          hotelId,
          roomId,
          checkInDate: cIn,
          checkOutDate: cOut,
          guestsCount: 2,
        },
      })
    );

    const results = await Promise.all(attempts);
    const successes = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);

    assert.equal(successes.length, 1, 'Exactly one concurrent booking must succeed');
    assert.equal(conflicts.length, 4, 'All other concurrent bookings must fail with 409');
  });

  it('handles pending booking expiration, confirmation rejection, and cancellation', async () => {
    const eIn = futureDateISO(40);
    const eOut = futureDateISO(42);

    // Create a pending booking and backdate its expiresAt
    const pendingRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: { hotelId, roomId, checkInDate: eIn, checkOutDate: eOut, guestsCount: 1 },
    });
    assert.equal(pendingRes.status, 201);
    const expiredId = pendingRes.data.data.booking.id;

    await Booking.updateOne(
      { _id: expiredId },
      { $set: { expiresAt: new Date(Date.now() - 60 * 1000) } }
    );

    // Availability is immediately released even before sweep
    const availAfterExpiry = await apiFetch(
      `/bookings/availability?roomId=${roomId}&checkInDate=${eIn}&checkOutDate=${eOut}`
    );
    assert.equal(availAfterExpiry.status, 200);
    assert.equal(availAfterExpiry.data.data.available, true);

    // Expired booking cannot be confirmed
    const confirmExpired = await apiFetch(`/bookings/${expiredId}/confirm`, {
      method: 'PATCH',
      token: user1Token,
    });
    assert.equal(confirmExpired.status, 409);

    // Create another expired hold and verify background sweep cancels it
    const pending2 = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: { hotelId, roomId, checkInDate: eIn, checkOutDate: eOut, guestsCount: 1 },
    });
    assert.equal(pending2.status, 201);
    await Booking.updateOne(
      { _id: pending2.data.data.booking.id },
      { $set: { expiresAt: new Date(Date.now() - 60 * 1000) } }
    );
    const sweptCount = await bookingService.expireStalePendingBookings();
    assert.ok(sweptCount >= 1);

    // Create -> Confirm -> Cancel (with payment refund)
    const cIn = futureDateISO(50);
    const cOut = futureDateISO(52);
    const bRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: { hotelId, roomId, checkInDate: cIn, checkOutDate: cOut, guestsCount: 2 },
    });
    assert.equal(bRes.status, 201);
    const bId = bRes.data.data.booking.id;

    const confRes = await apiFetch(`/bookings/${bId}/confirm`, {
      method: 'PATCH',
      token: user1Token,
    });
    assert.equal(confRes.status, 200);
    assert.equal(confRes.data.data.booking.status, 'confirmed');

    const cancelRes = await apiFetch(`/bookings/${bId}/cancel`, {
      method: 'PATCH',
      token: user1Token,
      body: { reason: 'Change of travel plans' },
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.data.data.booking.status, 'cancelled');

    const paymentDoc = await Payment.findOne({ bookingId: bId });
    assert.equal(paymentDoc.status, 'refunded');

    // Inventory is released after cancellation
    const availAfterCancel = await apiFetch(
      `/bookings/availability?roomId=${roomId}&checkInDate=${cIn}&checkOutDate=${cOut}`
    );
    assert.equal(availAfterCancel.data.data.available, true);
  });
});
