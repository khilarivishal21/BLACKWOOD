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
const PlatformSetting = require('../src/modules/admin/settings.model');
const authService = require('../src/modules/auth/auth.service');

const futureDateISO = (daysFromNow) => {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

describe('Dynamic PlatformSetting Integration in Booking Engine', () => {
  let server;
  let baseUrl;
  let userToken;
  let adminToken;
  let hotelId;
  let roomId;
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
    const uEmail = `dyn.user.${tag}@blackwood.test`;
    const oEmail = `dyn.owner.${tag}@blackwood.test`;
    const aEmail = `dyn.admin.${tag}@blackwood.test`;
    createdEmails.push(uEmail, oEmail, aEmail);

    const [, owner] = await User.create([
      { fullName: 'Dyn Guest', email: uEmail, password: 'Password123', role: 'USER' },
      { fullName: 'Dyn Owner', email: oEmail, password: 'Password123', role: 'HOTEL_OWNER' },
      { fullName: 'Dyn Admin', email: aEmail, password: 'Password123', role: 'ADMIN' },
    ]);

    userToken = (await authService.login({ email: uEmail, password: 'Password123' })).accessToken;
    adminToken = (await authService.login({ email: aEmail, password: 'Password123' })).accessToken;

    const hotel = await Hotel.create({
      ownerId: owner._id,
      name: `Dyn Settings Hotel ${tag}`,
      slug: `dyn-settings-hotel-${tag}`,
      description: 'Hotel for testing dynamic taxRate and pendingHoldMinutes.',
      address: { street: '1 Dyn Way', city: 'Mumbai', country: 'India' },
      starRating: 5,
      approvalStatus: 'APPROVED',
      isActive: true,
    });
    hotelId = hotel._id.toString();

    const room = await Room.create({
      hotelId,
      roomNumber: 'DYN-101',
      title: 'Dyn Suite',
      type: 'SUITE',
      description: 'Dynamic settings test suite.',
      pricePerNight: 500,
      currency: 'USD',
      maxOccupancy: 2,
      status: 'AVAILABLE',
      isActive: true,
    });
    roomId = room._id.toString();
  });

  after(async () => {
    await PlatformSetting.deleteMany({ key: 'global' });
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

  it('applies updated taxRate, pendingHoldMinutes, and maintenanceMode to bookings', async () => {
    // Update settings to 18% tax and 25-minute pending hold
    const patchRes = await fetch(`${baseUrl}/admin/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ taxRate: 0.18, pendingHoldMinutes: 25, maintenanceMode: false }),
    });
    assert.equal(patchRes.status, 200);

    const d1 = futureDateISO(10);
    const d2 = futureDateISO(12);

    const availRes = await fetch(
      `${baseUrl}/bookings/availability?roomId=${roomId}&checkInDate=${d1}&checkOutDate=${d2}`
    );
    const availJson = await availRes.json();
    assert.equal(availRes.status, 200);
    assert.equal(availJson.data.taxAmount, 180);
    assert.equal(availJson.data.totalAmount, 1180);

    const bookRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        hotelId,
        roomId,
        checkInDate: d1,
        checkOutDate: d2,
        guestsCount: 2,
      }),
    });
    const bookJson = await bookRes.json();
    assert.equal(bookRes.status, 201);
    assert.equal(bookJson.data.booking.taxAmount, 180);
    assert.equal(bookJson.data.booking.totalAmount, 1180);

    const holdMs =
      new Date(bookJson.data.booking.expiresAt).getTime() -
      new Date(bookJson.data.booking.createdAt).getTime();
    assert.ok(holdMs >= 24 * 60 * 1000 && holdMs <= 26 * 60 * 1000);

    // Enable maintenance mode -> new booking rejected with 503
    await fetch(`${baseUrl}/admin/settings`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ maintenanceMode: true }),
    });

    const maintRes = await fetch(`${baseUrl}/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        hotelId,
        roomId,
        checkInDate: futureDateISO(20),
        checkOutDate: futureDateISO(22),
        guestsCount: 2,
      }),
    });
    assert.equal(maintRes.status, 503);
  });
});
