const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const mongoose = require('mongoose');

const { connectDB } = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/modules/users/user.model');
const Hotel = require('../src/modules/hotels/hotel.model');
const Room = require('../src/modules/rooms/room.model');
const Booking = require('../src/modules/bookings/booking.model');
const authService = require('../src/modules/auth/auth.service');
const { generateBookingReference } = require('../src/utils/validators');

describe('Room Management Module Integration', () => {
  let server;
  let baseUrl;
  let userToken;
  let owner1Token;
  let owner2Token;
  let adminToken;
  let hotel1Id;
  let hotel2Id;
  const createdEmails = [];
  const uploadedPaths = [];
  const originalProvider = process.env.STORAGE_PROVIDER;

  before(async () => {
    process.env.STORAGE_PROVIDER = 'local';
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
    const uEmail = `room.user.${tag}@blackwood.test`;
    const o1Email = `room.owner1.${tag}@blackwood.test`;
    const o2Email = `room.owner2.${tag}@blackwood.test`;
    const aEmail = `room.admin.${tag}@blackwood.test`;
    createdEmails.push(uEmail, o1Email, o2Email, aEmail);

    const [, o1, o2] = await User.create([
      { fullName: 'Room Guest', email: uEmail, password: 'Password123', role: 'USER' },
      { fullName: 'Room Owner 1', email: o1Email, password: 'Password123', role: 'HOTEL_OWNER' },
      { fullName: 'Room Owner 2', email: o2Email, password: 'Password123', role: 'HOTEL_OWNER' },
      { fullName: 'Room Admin', email: aEmail, password: 'Password123', role: 'ADMIN' },
    ]);

    userToken = (await authService.login({ email: uEmail, password: 'Password123' })).accessToken;
    owner1Token = (await authService.login({ email: o1Email, password: 'Password123' })).accessToken;
    owner2Token = (await authService.login({ email: o2Email, password: 'Password123' })).accessToken;
    adminToken = (await authService.login({ email: aEmail, password: 'Password123' })).accessToken;

    const [h1, h2] = await Hotel.create([
      {
        ownerId: o1._id,
        name: `Blackwood Room Manor ${tag}`,
        slug: `blackwood-room-manor-${tag}`,
        description: 'Luxury heritage manor for Room Management integration tests.',
        address: { street: '1 King Rd', city: 'Mumbai', country: 'India' },
        starRating: 5,
        approvalStatus: 'APPROVED',
        isActive: true,
      },
      {
        ownerId: o2._id,
        name: `Blackwood Sister Hotel ${tag}`,
        slug: `blackwood-sister-hotel-${tag}`,
        description: 'Second hotel to test cross-hotel room isolation.',
        address: { street: '2 Queen Rd', city: 'Delhi', country: 'India' },
        starRating: 5,
        approvalStatus: 'APPROVED',
        isActive: true,
      },
    ]);

    hotel1Id = h1._id.toString();
    hotel2Id = h2._id.toString();
  });

  after(async () => {
    process.env.STORAGE_PROVIDER = originalProvider;
    await Booking.deleteMany({ hotelId: { $in: [hotel1Id, hotel2Id] } });
    await Room.deleteMany({ hotelId: { $in: [hotel1Id, hotel2Id] } });
    await Hotel.deleteMany({ _id: { $in: [hotel1Id, hotel2Id] } });
    if (createdEmails.length > 0) {
      await User.deleteMany({ email: { $in: createdEmails } });
    }
    for (const rel of uploadedPaths) {
      await fs.unlink(path.resolve(__dirname, '..', rel.replace(/^\//, ''))).catch(() => {});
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

  it('enforces RBAC, ownership, duplicate roomNumber rejection, and cross-hotel isolation', async () => {
    const payload = {
      roomNumber: '101-A',
      type: 'DELUXE',
      description: 'Corner deluxe room with ocean view and marble bath.',
      pricePerNight: 350,
      currency: 'USD',
      maxOccupancy: 3,
      bedCount: 1,
      bedType: 'King',
      amenities: ['Ocean View', 'Minibar', 'Balcony'],
    };

    // USER cannot create
    const userRes = await apiFetch(`/hotels/${hotel1Id}/rooms`, {
      method: 'POST',
      token: userToken,
      body: payload,
    });
    assert.equal(userRes.status, 403);

    // Other HOTEL_OWNER cannot create in hotel1
    const otherOwnerRes = await apiFetch(`/hotels/${hotel1Id}/rooms`, {
      method: 'POST',
      token: owner2Token,
      body: payload,
    });
    assert.equal(otherOwnerRes.status, 403);

    // Invalid input rejected
    const badRes = await apiFetch(`/hotels/${hotel1Id}/rooms`, {
      method: 'POST',
      token: owner1Token,
      body: { roomNumber: '101', type: 'INVALID', pricePerNight: -5, maxOccupancy: 0 },
    });
    assert.equal(badRes.status, 400);

    // Valid creation by owning HOTEL_OWNER
    const created = await apiFetch(`/hotels/${hotel1Id}/rooms`, {
      method: 'POST',
      token: owner1Token,
      body: payload,
    });
    assert.equal(created.status, 201);
    const room1 = created.data.data.room;
    assert.equal(room1.roomNumber, '101-A');
    assert.equal(room1.status, 'AVAILABLE');
    assert.equal(room1.bedConfiguration, '1 King Bed');

    // Duplicate roomNumber in same hotel -> 409
    const dupRes = await apiFetch(`/hotels/${hotel1Id}/rooms`, {
      method: 'POST',
      token: owner1Token,
      body: payload,
    });
    assert.equal(dupRes.status, 409);

    // Cross-hotel access prevention (accessing hotel1's room via hotel2 URL)
    const crossGet = await apiFetch(`/hotels/${hotel2Id}/rooms/${room1.id}`);
    assert.equal(crossGet.status, 404);

    const crossPatch = await apiFetch(`/hotels/${hotel2Id}/rooms/${room1.id}`, {
      method: 'PATCH',
      token: owner2Token,
      body: { pricePerNight: 999 },
    });
    assert.equal(crossPatch.status, 404);

    // Update room by owner
    const updated = await apiFetch(`/hotels/${hotel1Id}/rooms/${room1.id}`, {
      method: 'PATCH',
      token: owner1Token,
      body: { pricePerNight: 425, amenities: ['Ocean View', 'Butler'] },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.data.room.pricePerNight, 425);
  });

  it('supports search, filtering, sorting, pagination, image upload, status transitions, and active-booking protection', async () => {
    // Create two more rooms (one via ADMIN)
    const r2 = await apiFetch(`/hotels/${hotel1Id}/rooms`, {
      method: 'POST',
      token: owner1Token,
      body: {
        roomNumber: '202-S',
        type: 'SUITE',
        description: 'Signature suite with private plunge pool.',
        pricePerNight: 850,
        maxOccupancy: 4,
        bedCount: 2,
        bedType: 'Queen',
        amenities: ['Plunge Pool', 'Spa Bath'],
      },
    });
    assert.equal(r2.status, 201);
    const suiteId = r2.data.data.room.id;

    const r3 = await apiFetch(`/hotels/${hotel1Id}/rooms`, {
      method: 'POST',
      token: adminToken,
      body: {
        roomNumber: '303-E',
        type: 'EXECUTIVE',
        description: 'Executive suite with private study.',
        pricePerNight: 600,
        maxOccupancy: 2,
        amenities: ['Workspace', 'Lounge Access'],
        status: 'MAINTENANCE',
      },
    });
    assert.equal(r3.status, 201);
    const execId = r3.data.data.room.id;

    // Public listing excludes MAINTENANCE room
    const pubList = await apiFetch(`/hotels/${hotel1Id}/rooms?sortBy=pricePerNight&order=asc`);
    assert.equal(pubList.status, 200);
    assert.equal(pubList.data.data.items.some((r) => r.id === execId), false);
    assert.ok(pubList.data.data.items.some((r) => r.id === suiteId));

    // Owner filtering by status, type, price range, amenities, pagination
    const ownerFiltered = await apiFetch(
      `/hotels/${hotel1Id}/rooms?type=SUITE&minPrice=700&maxPrice=900&amenities=Plunge%20Pool&page=1&limit=5`,
      { token: owner1Token }
    );
    assert.equal(ownerFiltered.status, 200);
    assert.equal(ownerFiltered.data.data.items.length, 1);
    assert.equal(ownerFiltered.data.data.items[0].id, suiteId);

    // Room image upload & deletion
    const form = new FormData();
    form.append(
      'images',
      new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: 'image/png' }),
      'room.png'
    );
    const upRes = await fetch(`${baseUrl}/hotels/${hotel1Id}/rooms/${suiteId}/images`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${owner1Token}` },
      body: form,
    });
    const upJson = await upRes.json();
    assert.equal(upRes.status, 200);
    assert.equal(upJson.data.uploaded.length, 1);
    uploadedPaths.push(upJson.data.uploaded[0].url);

    const delImgRes = await apiFetch(`/hotels/${hotel1Id}/rooms/${suiteId}/images`, {
      method: 'DELETE',
      token: owner1Token,
      body: { publicId: upJson.data.uploaded[0].publicId },
    });
    assert.equal(delImgRes.status, 200);
    assert.equal(delImgRes.data.data.images.length, 0);

    // Status transition: MAINTENANCE -> AVAILABLE
    const toAvail = await apiFetch(`/hotels/${hotel1Id}/rooms/${execId}/status`, {
      method: 'PATCH',
      token: owner1Token,
      body: { status: 'AVAILABLE' },
    });
    assert.equal(toAvail.status, 200);
    assert.equal(toAvail.data.data.room.isActive, true);

    // Active booking protection: insert an active booking on suiteId
    const guest = await User.findOne({ email: createdEmails[0] });
    await Booking.create({
      bookingReference: generateBookingReference(),
      userId: guest._id,
      hotelId: hotel1Id,
      roomId: suiteId,
      checkInDate: new Date('2027-03-10T00:00:00.000Z'),
      checkOutDate: new Date('2027-03-12T00:00:00.000Z'),
      nights: 2,
      guestsCount: 2,
      pricePerNightSnapshot: 850,
      totalAmount: 1700,
      status: 'confirmed',
    });

    const blockedDeactivate = await apiFetch(`/hotels/${hotel1Id}/rooms/${suiteId}`, {
      method: 'DELETE',
      token: owner1Token,
    });
    assert.equal(blockedDeactivate.status, 409);

    // Room without active bookings can be deactivated
    const okDeactivate = await apiFetch(`/hotels/${hotel1Id}/rooms/${execId}`, {
      method: 'DELETE',
      token: owner1Token,
    });
    assert.equal(okDeactivate.status, 200);
    assert.equal(okDeactivate.data.data.room.status, 'INACTIVE');
    assert.equal(okDeactivate.data.data.room.isActive, false);
  });
});
