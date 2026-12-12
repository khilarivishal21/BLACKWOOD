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
const authService = require('../src/modules/auth/auth.service');
const bookingService = require('../src/modules/bookings/booking.service');

const futureDateISO = (daysFromNow) => {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

describe('Phase 7: Booking Engine, Concurrency Stress & Lifecycle Integration', () => {
  let server;
  let baseUrl;
  let user1Token;
  let user2Token;
  let owner1Token;
  let owner2Token;
  let adminToken;
  let hotelId;
  let room1Id;
  let room2Id;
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
    const u1 = `p7.user1.${tag}@blackwood.test`;
    const u2 = `p7.user2.${tag}@blackwood.test`;
    const o1 = `p7.owner1.${tag}@blackwood.test`;
    const o2 = `p7.owner2.${tag}@blackwood.test`;
    const a1 = `p7.admin.${tag}@blackwood.test`;
    createdEmails.push(u1, u2, o1, o2, a1);

    const [, , owner1] = await User.create([
      { fullName: 'Guest One', email: u1, password: 'Password123', role: 'USER' },
      { fullName: 'Guest Two', email: u2, password: 'Password123', role: 'USER' },
      { fullName: 'Owner One', email: o1, password: 'Password123', role: 'HOTEL_OWNER' },
      { fullName: 'Owner Two', email: o2, password: 'Password123', role: 'HOTEL_OWNER' },
      { fullName: 'Admin One', email: a1, password: 'Password123', role: 'ADMIN' },
    ]);

    user1Token = (await authService.login({ email: u1, password: 'Password123' })).accessToken;
    user2Token = (await authService.login({ email: u2, password: 'Password123' })).accessToken;
    owner1Token = (await authService.login({ email: o1, password: 'Password123' })).accessToken;
    owner2Token = (await authService.login({ email: o2, password: 'Password123' })).accessToken;
    adminToken = (await authService.login({ email: a1, password: 'Password123' })).accessToken;

    const hotel = await Hotel.create({
      ownerId: owner1._id,
      name: `Blackwood Phase7 Palace ${tag}`,
      slug: `blackwood-p7-palace-${tag}`,
      description: 'Luxury heritage hotel for Phase 7 Booking Engine verification.',
      address: { street: '1 Palace Rd', city: 'Jaipur', country: 'India' },
      starRating: 5,
      approvalStatus: 'APPROVED',
      isActive: true,
    });
    hotelId = hotel._id.toString();

    const [r1, r2, rInactive] = await Room.create([
      {
        hotelId: hotel._id,
        roomNumber: 'SUITE-101',
        title: 'Royal Courtyard Suite',
        type: 'SUITE',
        description: 'Spacious luxury suite with private terrace.',
        pricePerNight: 500,
        currency: 'USD',
        maxOccupancy: 3,
        bedConfiguration: '1 King Bed',
        status: 'AVAILABLE',
        isActive: true,
      },
      {
        hotelId: hotel._id,
        roomNumber: 'DELUXE-102',
        title: 'Garden Deluxe Room',
        type: 'DELUXE',
        description: 'Serene garden-facing room.',
        pricePerNight: 300,
        currency: 'USD',
        maxOccupancy: 2,
        bedConfiguration: '1 King Bed',
        status: 'AVAILABLE',
        isActive: true,
      },
      {
        hotelId: hotel._id,
        roomNumber: 'MAINT-103',
        title: 'Maintenance Suite',
        type: 'SUITE',
        description: 'Inactive suite.',
        pricePerNight: 400,
        currency: 'USD',
        maxOccupancy: 2,
        bedConfiguration: '1 King Bed',
        status: 'INACTIVE',
        isActive: false,
      },
    ]);

    room1Id = r1._id.toString();
    room2Id = r2._id.toString();
    inactiveRoomId = rInactive._id.toString();
  });

  after(async () => {
    if (hotelId) {
      await Booking.deleteMany({ hotelId });
      await Room.deleteMany({ hotelId });
      await Hotel.deleteOne({ _id: hotelId });
    }
    if (createdEmails.length > 0) {
      await User.deleteMany({ email: { $in: createdEmails } });
    }
    if (server) await new Promise((resolve) => server.close(resolve));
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

  it('validates dates, inactive rooms, mass-assignment, multiple rooms, same-day turnover, and idempotency', async () => {
    const d1 = futureDateISO(10);
    const d2 = futureDateISO(12);
    const d3 = futureDateISO(14);

    // Past check-in rejected
    const pastRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: {
        hotelId,
        roomId: room1Id,
        checkInDate: '2020-01-01',
        checkOutDate: d2,
        guestsCount: 1,
      },
    });
    assert.equal(pastRes.status, 400);

    // checkOut <= checkIn rejected
    const badRange = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: { hotelId, roomId: room1Id, checkInDate: d2, checkOutDate: d1, guestsCount: 1 },
    });
    assert.equal(badRange.status, 400);

    // Mass-assignment of totalAmount / status rejected
    const massAssign = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: {
        hotelId,
        roomId: room1Id,
        checkInDate: d1,
        checkOutDate: d2,
        guestsCount: 1,
        totalAmount: 1,
      },
    });
    assert.equal(massAssign.status, 400);

    // Inactive room rejected
    const inactiveRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: { hotelId, roomId: inactiveRoomId, checkInDate: d1, checkOutDate: d2, guestsCount: 1 },
    });
    assert.equal(inactiveRes.status, 404);

    // Successful booking with Idempotency-Key
    const idemKey = `p7-idem-${Date.now()}`;
    const createRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      headers: { 'Idempotency-Key': idemKey },
      body: { hotelId, roomId: room1Id, checkInDate: d1, checkOutDate: d2, guestsCount: 2 },
    });
    assert.equal(createRes.status, 201);
    const booking = createRes.data.data.booking;
    assert.equal(booking.status, 'PENDING');
    assert.equal(booking.totalAmount, 1120);

    // Idempotent replay
    const replayRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      headers: { 'Idempotency-Key': idemKey },
      body: { hotelId, roomId: room1Id, checkInDate: d1, checkOutDate: d2, guestsCount: 2 },
    });
    assert.equal(replayRes.status, 200);
    assert.equal(replayRes.data.data.replayed, true);
    assert.equal(replayRes.data.data.booking.id, booking.id);

    // Multiple rooms in same hotel for identical dates succeeds
    const room2Booking = await apiFetch('/bookings', {
      method: 'POST',
      token: user2Token,
      body: { hotelId, roomId: room2Id, checkInDate: d1, checkOutDate: d2, guestsCount: 2 },
    });
    assert.equal(room2Booking.status, 201);

    // Same-day checkout (d2) -> check-in (d2) succeeds
    const sameDayRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user2Token,
      body: { hotelId, roomId: room1Id, checkInDate: d2, checkOutDate: d3, guestsCount: 2 },
    });
    assert.equal(sameDayRes.status, 201);

    // Booking status, history pagination, reference, hotel owner & admin access
    const statusRes = await apiFetch(`/bookings/${booking.id}/status`, { token: user1Token });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.data.data.status, 'PENDING');

    const historyRes = await apiFetch('/bookings/history?page=1&limit=1', { token: user1Token });
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.data.data.items.length, 1);

    const ownerHotelBookings = await apiFetch(`/bookings/hotel/${hotelId}`, { token: owner1Token });
    assert.equal(ownerHotelBookings.status, 200);
    assert.ok(ownerHotelBookings.data.data.items.length >= 2);

    const otherOwnerBookings = await apiFetch(`/bookings/hotel/${hotelId}`, { token: owner2Token });
    assert.equal(otherOwnerBookings.status, 403);

    const unauthGet = await apiFetch(`/bookings/${booking.id}`, { token: user2Token });
    assert.equal(unauthGet.status, 403);
  });

  it('concurrency stress test: 10 simultaneous requests for same room/dates allow at most 1 booking', async () => {
    const cIn = futureDateISO(60);
    const cOut = futureDateISO(62);

    const attempts = Array.from({ length: 10 }, (_, idx) =>
      apiFetch('/bookings', {
        method: 'POST',
        token: idx % 2 === 0 ? user1Token : user2Token,
        body: {
          hotelId,
          roomId: room1Id,
          checkInDate: cIn,
          checkOutDate: cOut,
          guestsCount: 2,
        },
      })
    );

    const results = await Promise.all(attempts);
    const successes = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);

    assert.equal(successes.length, 1, 'Exactly one of 10 concurrent bookings must succeed');
    assert.equal(conflicts.length, 9, 'All 9 conflicting requests must fail with 409');
  });

  it('handles transaction rollback, expiration, cancellation rules, and admin audit override', async () => {
    // Transaction rollback verification: exceed maxOccupancy after locking Room -> lockVersion must roll back!
    const roomBefore = await Room.findById(room2Id);
    const lockBefore = roomBefore.bookingLockVersion;

    const rollbackRes = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: {
        hotelId,
        roomId: room2Id,
        checkInDate: futureDateISO(70),
        checkOutDate: futureDateISO(72),
        guestsCount: 10, // exceeds room2 maxOccupancy=2 inside transaction
      },
    });
    assert.equal(rollbackRes.status, 400);
    const roomAfter = await Room.findById(room2Id);
    assert.equal(roomAfter.bookingLockVersion, lockBefore, 'Transaction rollback must revert Room.bookingLockVersion');

    // Expiration: expired booking transitions to EXPIRED and cannot be confirmed or cancelled
    const expIn = futureDateISO(80);
    const expOut = futureDateISO(82);
    const expCreate = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: { hotelId, roomId: room1Id, checkInDate: expIn, checkOutDate: expOut, guestsCount: 1 },
    });
    const expId = expCreate.data.data.booking.id;

    await Booking.updateOne(
      { _id: expId },
      { $set: { expiresAt: new Date(Date.now() - 60 * 1000) } }
    );

    const swept = await bookingService.expireStalePendingBookings();
    assert.ok(swept >= 1);

    const expStatus = await apiFetch(`/bookings/${expId}/status`, { token: user1Token });
    assert.equal(expStatus.data.data.status, 'EXPIRED');

    const cancelExpired = await apiFetch(`/bookings/${expId}/cancel`, {
      method: 'PATCH',
      token: user1Token,
    });
    assert.equal(cancelExpired.status, 409);

    // Create -> Confirm -> Cancel -> Repeated Cancel rejected
    const cIn = futureDateISO(90);
    const cOut = futureDateISO(92);
    const bCreate = await apiFetch('/bookings', {
      method: 'POST',
      token: user1Token,
      body: { hotelId, roomId: room1Id, checkInDate: cIn, checkOutDate: cOut, guestsCount: 1 },
    });
    const bId = bCreate.data.data.booking.id;

    const conf = await apiFetch(`/bookings/${bId}/confirm`, { method: 'PATCH', token: user1Token });
    assert.equal(conf.status, 200);
    assert.equal(conf.data.data.booking.status, 'CONFIRMED');

    const cancel1 = await apiFetch(`/bookings/${bId}/cancel`, {
      method: 'PATCH',
      token: user1Token,
      body: { reason: 'Flight rescheduled' },
    });
    assert.equal(cancel1.status, 200);
    assert.equal(cancel1.data.data.booking.status, 'CANCELLED');

    const cancel2 = await apiFetch(`/bookings/${bId}/cancel`, {
      method: 'PATCH',
      token: user1Token,
    });
    assert.equal(cancel2.status, 409);

    // Admin override with audit log
    const adminOver = await apiFetch(`/bookings/${bId}/admin-override`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'CONFIRMED', reason: 'VIP courtesy reinstatement' },
    });
    assert.equal(adminOver.status, 200);
    assert.equal(adminOver.data.data.booking.status, 'CONFIRMED');
    assert.equal(adminOver.data.data.booking.auditLogs.length, 1);
    assert.equal(adminOver.data.data.booking.auditLogs[0].action, 'ADMIN_STATUS_OVERRIDE');
  });
});
