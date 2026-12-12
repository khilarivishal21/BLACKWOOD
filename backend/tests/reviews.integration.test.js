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
const authService = require('../src/modules/auth/auth.service');
const { generateBookingReference } = require('../src/utils/validators');

describe('Phase 9: Reviews, Ratings Aggregation & Moderation Integration', () => {
  let server;
  let baseUrl;
  let user1Token;
  let user2Token;
  let ownerToken;
  let adminToken;
  let user1Id;
  let user2Id;
  let ownerId;
  let hotelId;
  let roomId;
  let completedBooking1Id;
  let completedBooking2Id;
  let completedBooking3Id;
  let pendingBookingId;
  let cancelledBookingId;
  let ownerBookingId;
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
    const u1 = `rev.user1.${tag}@blackwood.test`;
    const u2 = `rev.user2.${tag}@blackwood.test`;
    const o1 = `rev.owner.${tag}@blackwood.test`;
    const a1 = `rev.admin.${tag}@blackwood.test`;
    createdEmails.push(u1, u2, o1, a1);

    const [user1, user2, owner] = await User.create([
      { fullName: 'Reviewer One', email: u1, password: 'Password123', role: 'USER' },
      { fullName: 'Reviewer Two', email: u2, password: 'Password123', role: 'USER' },
      { fullName: 'Hotel Owner', email: o1, password: 'Password123', role: 'HOTEL_OWNER' },
      { fullName: 'Review Admin', email: a1, password: 'Password123', role: 'ADMIN' },
    ]);

    user1Id = user1._id;
    user2Id = user2._id;
    ownerId = owner._id;

    user1Token = (await authService.login({ email: u1, password: 'Password123' })).accessToken;
    user2Token = (await authService.login({ email: u2, password: 'Password123' })).accessToken;
    ownerToken = (await authService.login({ email: o1, password: 'Password123' })).accessToken;
    adminToken = (await authService.login({ email: a1, password: 'Password123' })).accessToken;

    const hotel = await Hotel.create({
      ownerId: owner._id,
      name: `Blackwood Review Grand ${tag}`,
      slug: `blackwood-review-grand-${tag}`,
      description: 'Heritage palace for Phase 9 reviews and ratings verification.',
      address: { street: '1 Royal Rd', city: 'Udaipur', country: 'India' },
      starRating: 5,
      approvalStatus: 'APPROVED',
      isActive: true,
    });
    hotelId = hotel._id.toString();

    const room = await Room.create({
      hotelId: hotel._id,
      roomNumber: 'REV-101',
      title: 'Maharaja Suite',
      type: 'SUITE',
      description: 'Suite for review integration tests.',
      pricePerNight: 600,
      maxOccupancy: 2,
      status: 'AVAILABLE',
      isActive: true,
    });
    roomId = room._id;

    const [b1, b2, b3, bPend, bCanc, bOwner] = await Booking.create([
      {
        bookingReference: generateBookingReference(),
        userId: user1Id,
        hotelId,
        roomId,
        checkInDate: new Date('2026-01-01T00:00:00.000Z'),
        checkOutDate: new Date('2026-01-03T00:00:00.000Z'),
        nights: 2,
        guestsCount: 2,
        pricePerNightSnapshot: 600,
        totalAmount: 1200,
        status: 'CHECKED_OUT',
      },
      {
        bookingReference: generateBookingReference(),
        userId: user2Id,
        hotelId,
        roomId,
        checkInDate: new Date('2026-01-05T00:00:00.000Z'),
        checkOutDate: new Date('2026-01-07T00:00:00.000Z'),
        nights: 2,
        guestsCount: 1,
        pricePerNightSnapshot: 600,
        totalAmount: 1200,
        status: 'CHECKED_OUT',
      },
      {
        bookingReference: generateBookingReference(),
        userId: user1Id,
        hotelId,
        roomId,
        checkInDate: new Date('2026-01-10T00:00:00.000Z'),
        checkOutDate: new Date('2026-01-12T00:00:00.000Z'),
        nights: 2,
        guestsCount: 1,
        pricePerNightSnapshot: 600,
        totalAmount: 1200,
        status: 'CHECKED_OUT',
      },
      {
        bookingReference: generateBookingReference(),
        userId: user1Id,
        hotelId,
        roomId,
        checkInDate: new Date('2027-02-01T00:00:00.000Z'),
        checkOutDate: new Date('2027-02-03T00:00:00.000Z'),
        nights: 2,
        guestsCount: 1,
        pricePerNightSnapshot: 600,
        totalAmount: 1200,
        status: 'PENDING',
      },
      {
        bookingReference: generateBookingReference(),
        userId: user1Id,
        hotelId,
        roomId,
        checkInDate: new Date('2026-02-10T00:00:00.000Z'),
        checkOutDate: new Date('2026-02-12T00:00:00.000Z'),
        nights: 2,
        guestsCount: 1,
        pricePerNightSnapshot: 600,
        totalAmount: 1200,
        status: 'CANCELLED',
      },
      {
        bookingReference: generateBookingReference(),
        userId: ownerId,
        hotelId,
        roomId,
        checkInDate: new Date('2026-03-01T00:00:00.000Z'),
        checkOutDate: new Date('2026-03-03T00:00:00.000Z'),
        nights: 2,
        guestsCount: 1,
        pricePerNightSnapshot: 600,
        totalAmount: 1200,
        status: 'CHECKED_OUT',
      },
    ]);

    completedBooking1Id = b1._id.toString();
    completedBooking2Id = b2._id.toString();
    completedBooking3Id = b3._id.toString();
    pendingBookingId = bPend._id.toString();
    cancelledBookingId = bCanc._id.toString();
    ownerBookingId = bOwner._id.toString();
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
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.close();
  });

  const apiFetch = async (urlPath, { method = 'GET', body, token } = {}) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  };

  it('enforces eligibility, owner blocking, invalid ratings, and concurrent duplicate prevention', async () => {
    // Pending & cancelled bookings cannot be reviewed
    const pendRes = await apiFetch('/reviews', {
      method: 'POST',
      token: user1Token,
      body: { bookingId: pendingBookingId, rating: 5, comment: 'Trying to review a pending stay.' },
    });
    assert.equal(pendRes.status, 409);

    const cancRes = await apiFetch('/reviews', {
      method: 'POST',
      token: user1Token,
      body: { bookingId: cancelledBookingId, rating: 4, comment: 'Trying to review a cancelled stay.' },
    });
    assert.equal(cancRes.status, 409);

    // Invalid rating
    const badRating = await apiFetch('/reviews', {
      method: 'POST',
      token: user1Token,
      body: { bookingId: completedBooking1Id, rating: 6, comment: 'Rating above 5 should fail.' },
    });
    assert.equal(badRating.status, 400);

    // Hotel owner cannot review own hotel
    const ownerSelfReview = await apiFetch('/reviews', {
      method: 'POST',
      token: ownerToken,
      body: { bookingId: ownerBookingId, rating: 5, comment: 'Self review of my own luxury property.' },
    });
    assert.equal(ownerSelfReview.status, 403);

    // User2 cannot review User1's booking
    const wrongUser = await apiFetch('/reviews', {
      method: 'POST',
      token: user2Token,
      body: { bookingId: completedBooking1Id, rating: 5, comment: 'Trying to review another user stay.' },
    });
    assert.equal(wrongUser.status, 403);

    // Concurrent review submissions for same booking -> only 1 succeeds, others 409
    const concurrent = await Promise.all([
      apiFetch('/reviews', {
        method: 'POST',
        token: user1Token,
        body: {
          bookingId: completedBooking1Id,
          rating: 5,
          title: 'Sublime Palace',
          comment: 'Impeccable heritage ambiance and world-class concierge.',
        },
      }),
      apiFetch('/reviews', {
        method: 'POST',
        token: user1Token,
        body: {
          bookingId: completedBooking1Id,
          rating: 5,
          title: 'Sublime Palace',
          comment: 'Impeccable heritage ambiance and world-class concierge.',
        },
      }),
    ]);

    const okCount = concurrent.filter((r) => r.status === 201).length;
    const conflictCount = concurrent.filter((r) => r.status === 409).length;
    assert.equal(okCount, 1);
    assert.equal(conflictCount, 1);
  });

  it('supports moderation, public visibility, rating aggregation, sorting, pagination, update, and deletion', async () => {
    // Submit second & third reviews
    const r2 = await apiFetch('/reviews', {
      method: 'POST',
      token: user2Token,
      body: {
        bookingId: completedBooking2Id,
        rating: 3,
        title: 'Good stay',
        comment: 'Lovely rooms though breakfast service was slightly slow.',
      },
    });
    assert.equal(r2.status, 201);
    const rev2Id = r2.data.data.review.id;

    const r3 = await apiFetch('/reviews', {
      method: 'POST',
      token: user1Token,
      body: {
        bookingId: completedBooking3Id,
        rating: 4,
        title: 'Refined retreat',
        comment: 'Serene lake views and attentive evening turndown service.',
      },
    });
    assert.equal(r3.status, 201);
    const rev3Id = r3.data.data.review.id;

    // Public cannot see PENDING reviews yet
    const pubBefore = await apiFetch(`/reviews/hotel/${hotelId}`);
    assert.equal(pubBefore.status, 200);
    assert.equal(pubBefore.data.data.items.length, 0);

    const pubSingleHidden = await apiFetch(`/reviews/${rev2Id}`);
    assert.equal(pubSingleHidden.status, 404);

    // Non-admin cannot access pending queue or moderate
    const userMod = await apiFetch(`/reviews/admin/${rev2Id}/moderate`, {
      method: 'PATCH',
      token: user1Token,
      body: { status: 'APPROVED' },
    });
    assert.equal(userMod.status, 403);

    // Admin fetches pending reviews and approves r1 (5★) & r2 (3★), rejects r3 (4★)
    const pendingList = await apiFetch('/reviews/admin/pending', { token: adminToken });
    assert.equal(pendingList.status, 200);
    assert.ok(pendingList.data.data.items.length >= 3);

    const myReviews = await apiFetch('/reviews/my-reviews', { token: user1Token });
    assert.equal(myReviews.status, 200);
    assert.equal(myReviews.data.data.items.length, 2);
    const rev1Id = myReviews.data.data.items.find((r) => r.bookingId === completedBooking1Id).id;

    await apiFetch(`/reviews/admin/${rev1Id}/moderate`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'APPROVED' },
    });
    await apiFetch(`/reviews/admin/${rev2Id}/moderate`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'APPROVED' },
    });
    const rejRes = await apiFetch(`/reviews/admin/${rev3Id}/moderate`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'REJECTED', reason: 'Off-topic content' },
    });
    assert.equal(rejRes.status, 200);
    assert.equal(rejRes.data.data.review.status, 'REJECTED');

    // Summary: average of 5 and 3 = 4.0, totalReviews = 2, distribution {5:1, 3:1}
    const summary1 = await apiFetch(`/reviews/hotel/${hotelId}/summary`);
    assert.equal(summary1.status, 200);
    assert.equal(summary1.data.data.averageRating, 4);
    assert.equal(summary1.data.data.totalReviews, 2);
    assert.equal(summary1.data.data.distribution[5], 1);
    assert.equal(summary1.data.data.distribution[3], 1);

    const hotelDoc1 = await Hotel.findById(hotelId);
    assert.equal(hotelDoc1.averageRating, 4);
    assert.equal(hotelDoc1.totalReviews, 2);

    // Sorting by highest_rating & pagination
    const sortedHigh = await apiFetch(
      `/reviews/hotel/${hotelId}?sortBy=highest_rating&page=1&limit=1`
    );
    assert.equal(sortedHigh.status, 200);
    assert.equal(sortedHigh.data.data.items.length, 1);
    assert.equal(sortedHigh.data.data.items[0].rating, 5);
    assert.equal(sortedHigh.data.data.pagination.totalPages, 2);

    // Ownership check on update/delete
    const wrongUpdate = await apiFetch(`/reviews/${rev2Id}`, {
      method: 'PATCH',
      token: user1Token,
      body: { rating: 1 },
    });
    assert.equal(wrongUpdate.status, 403);

    // Author updates rev2 rating from 3 -> 5 -> averageRating recalculates to 5.0
    const updRev2 = await apiFetch(`/reviews/${rev2Id}`, {
      method: 'PATCH',
      token: user2Token,
      body: { rating: 5 },
    });
    assert.equal(updRev2.status, 200);

    const summary2 = await apiFetch(`/reviews/hotel/${hotelId}/summary`);
    assert.equal(summary2.data.data.averageRating, 5);

    // Delete rev1 -> totalReviews drops to 1
    const delRev1 = await apiFetch(`/reviews/${rev1Id}`, {
      method: 'DELETE',
      token: user1Token,
    });
    assert.equal(delRev1.status, 200);

    const summary3 = await apiFetch(`/reviews/hotel/${hotelId}/summary`);
    assert.equal(summary3.data.data.totalReviews, 1);
    assert.equal(summary3.data.data.averageRating, 5);
  });
});
