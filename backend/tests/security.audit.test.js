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
const Review = require('../src/modules/reviews/review.model');
const PlatformSetting = require('../src/modules/admin/settings.model');
const authService = require('../src/modules/auth/auth.service');
const { stripUnsafeKeys } = require('../src/middleware/sanitize.middleware');
const { generateBookingReference } = require('../src/utils/validators');

describe('Phase 13: Security Audit, NoSQL Sanitization, Review Reporting & Settings', () => {
  let server;
  let baseUrl;
  let user1Token;
  let user2Token;
  let adminToken;
  let reviewId;
  let hotelId;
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
    const u1 = `sec.u1.${tag}@blackwood.test`;
    const u2 = `sec.u2.${tag}@blackwood.test`;
    const o1 = `sec.o1.${tag}@blackwood.test`;
    const a1 = `sec.a1.${tag}@blackwood.test`;
    createdEmails.push(u1, u2, o1, a1);

    const [user1, , owner] = await User.create([
      { fullName: 'Sec User 1', email: u1, password: 'Password123', role: 'USER' },
      { fullName: 'Sec User 2', email: u2, password: 'Password123', role: 'USER' },
      { fullName: 'Sec Owner', email: o1, password: 'Password123', role: 'HOTEL_OWNER' },
      { fullName: 'Sec Admin', email: a1, password: 'Password123', role: 'ADMIN' },
    ]);

    user1Token = (await authService.login({ email: u1, password: 'Password123' })).accessToken;
    user2Token = (await authService.login({ email: u2, password: 'Password123' })).accessToken;
    adminToken = (await authService.login({ email: a1, password: 'Password123' })).accessToken;

    const hotel = await Hotel.create({
      ownerId: owner._id,
      name: `Sec Hotel ${tag}`,
      slug: `sec-hotel-${tag}`,
      description: 'Hotel for Phase 13 security audit and review reporting.',
      address: { street: '1 Sec Way', city: 'Mumbai', country: 'India' },
      starRating: 5,
      approvalStatus: 'APPROVED',
      isActive: true,
    });
    hotelId = hotel._id;

    const room = await Room.create({
      hotelId,
      roomNumber: 'SEC-101',
      title: 'Sec Suite',
      type: 'SUITE',
      description: 'Security test suite.',
      pricePerNight: 500,
      maxOccupancy: 2,
      status: 'AVAILABLE',
      isActive: true,
    });

    const booking = await Booking.create({
      bookingReference: generateBookingReference(),
      userId: user1._id,
      hotelId,
      roomId: room._id,
      checkInDate: new Date('2026-01-01T00:00:00.000Z'),
      checkOutDate: new Date('2026-01-03T00:00:00.000Z'),
      nights: 2,
      guestsCount: 1,
      pricePerNightSnapshot: 500,
      totalAmount: 1000,
      status: 'CHECKED_OUT',
    });

    const rev = await Review.create({
      hotelId,
      userId: user1._id,
      bookingId: booking._id,
      rating: 5,
      comment: 'Verified stay for security audit and report testing.',
      status: 'APPROVED',
      isVisible: true,
    });
    reviewId = rev._id.toString();
  });

  after(async () => {
    if (hotelId) {
      await Review.deleteMany({ hotelId });
      await Booking.deleteMany({ hotelId });
      await Room.deleteMany({ hotelId });
      await Hotel.deleteOne({ _id: hotelId });
    }
    if (createdEmails.length > 0) {
      await User.deleteMany({ email: { $in: createdEmails } });
    }
    await PlatformSetting.deleteMany({ key: 'global' });
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.close();
  });

  it('strips NoSQL operators, sets Helmet headers, and enforces CORS', async () => {
    const cleaned = stripUnsafeKeys({
      email: { $ne: null },
      nested: { 'user.role': 'ADMIN', ok: 'value' },
    });
    assert.deepEqual(cleaned, { email: {}, nested: { ok: 'value' } });

    // NoSQL injection login attempt must fail safely (400), never authenticate
    const nosqlLogin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
      body: JSON.stringify({ email: { $gt: '' }, password: { $ne: null } }),
    });
    assert.equal(nosqlLogin.status, 400);
    assert.equal(nosqlLogin.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(nosqlLogin.headers.get('access-control-allow-origin'), 'http://localhost:5173');

    // Disallowed origin must be rejected by CORS and not receive Access-Control-Allow-Origin
    const evilOrigin = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(evilOrigin.status, 403);
    assert.equal(evilOrigin.headers.get('access-control-allow-origin'), null);
  });

  it('supports review reporting with duplicate prevention and persistent platform settings', async () => {
    // Author cannot report own review
    const selfReport = await fetch(`${baseUrl}/reviews/${reviewId}/report`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ reason: 'Self report test' }),
    });
    assert.equal(selfReport.status, 400);

    // Other user reports review -> 200, second attempt -> 409
    const rep1 = await fetch(`${baseUrl}/reviews/${reviewId}/report`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user2Token}`,
      },
      body: JSON.stringify({ reason: 'Contains promotional link' }),
    });
    assert.equal(rep1.status, 200);
    const rep1Json = await rep1.json();
    assert.equal(rep1Json.data.reportCount, 1);

    const rep2 = await fetch(`${baseUrl}/reviews/${reviewId}/report`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user2Token}`,
      },
      body: JSON.stringify({ reason: 'Duplicate report' }),
    });
    assert.equal(rep2.status, 409);

    // Non-admin blocked from platform settings
    const userSettings = await fetch(`${baseUrl}/admin/settings`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert.equal(userSettings.status, 403);

    // Admin reads and updates persistent settings
    const adminGet = await fetch(`${baseUrl}/admin/settings`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminGet.status, 200);

    const adminPatch = await fetch(`${baseUrl}/admin/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ taxRate: 0.15, pendingHoldMinutes: 20 }),
    });
    assert.equal(adminPatch.status, 200);
    const patchJson = await adminPatch.json();
    assert.equal(patchJson.data.settings.taxRate, 0.15);
    assert.equal(patchJson.data.settings.pendingHoldMinutes, 20);
  });
});
