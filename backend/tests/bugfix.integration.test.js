const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../src/app');
const { connectDB } = require('../src/config/db');
const Booking = require('../src/modules/bookings/booking.model');
const Payment = require('../src/modules/payments/payment.model');
const Room = require('../src/modules/rooms/room.model');
const { DEMO_PASSWORDS } = require('../src/scripts/seed');

const futureDateISO = (daysFromNow) =>
  new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

describe('Bugfix Verification: Walk-in Booking & Admin Room Edit/Save', () => {
  let server;
  let baseUrl;
  let receptionistToken;
  let adminToken;
  let createdBookingId;

  const apiFetch = async (path, { method = 'GET', token, body } = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  };

  before(async () => {
    const conn = await connectDB();
    assert.equal(conn.connected, true);

    server = await new Promise((resolve) => {
      const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

    const recLogin = await apiFetch('/auth/login/receptionist', {
      method: 'POST',
      body: { email: 'receptionist@blackwood.com', password: DEMO_PASSWORDS.RECEPTIONIST },
    });
    assert.equal(recLogin.status, 200);
    receptionistToken = recLogin.data.data.accessToken;

    const admLogin = await apiFetch('/auth/login/admin', {
      method: 'POST',
      body: { email: 'admin@blackwood.com', password: DEMO_PASSWORDS.ADMIN },
    });
    assert.equal(admLogin.status, 200);
    adminToken = admLogin.data.data.accessToken;
  });

  after(async () => {
    if (createdBookingId) {
      await Payment.deleteMany({ bookingId: createdBookingId });
      await Booking.deleteOne({ _id: createdBookingId });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
  });

  it('Bug 1: Receptionist loads available rooms with dates and creates a walk-in booking', async () => {
    const checkInDate = futureDateISO(40);
    const checkOutDate = futureDateISO(42);

    const roomsRes = await apiFetch(
      `/rooms?checkIn=${checkInDate}&checkOut=${checkOutDate}`,
      { token: receptionistToken }
    );
    assert.equal(roomsRes.status, 200);
    assert.ok(roomsRes.data.data.items.length >= 1);

    const custRes = await apiFetch('/reception/customers', { token: receptionistToken });
    assert.equal(custRes.status, 200);
    const customer = custRes.data.data.items[0];
    assert.ok(customer);

    const targetRoom = roomsRes.data.data.items[0];
    const beforeLock = (await Room.findById(targetRoom.id)).bookingLockVersion;

    const walkInRes = await apiFetch('/reception/walk-in', {
      method: 'POST',
      token: receptionistToken,
      body: {
        customerId: customer.id,
        roomId: targetRoom.id,
        checkInDate,
        checkOutDate,
        guestsCount: 1,
        recordOfflinePayment: true,
        paymentMethod: 'pay_at_hotel',
      },
    });
    assert.equal(walkInRes.status, 201);
    createdBookingId = walkInRes.data.data.booking.id;
    assert.equal(walkInRes.data.data.booking.status, 'CONFIRMED');
    assert.equal(walkInRes.data.data.booking.paymentStatus, 'PAID');

    const afterLock = (await Room.findById(targetRoom.id)).bookingLockVersion;
    assert.equal(afterLock, beforeLock + 1);
  });

  it('Bug 3: Admin edits existing DELUXE and PREMIUM rooms without duplicates or ID changes', async () => {
    const listBefore = await apiFetch('/admin/rooms', { token: adminToken });
    assert.equal(listBefore.status, 200);
    const roomsBefore = listBefore.data.data.items;
    const deluxe = roomsBefore.find((r) => r.category === 'DELUXE');
    const premium = roomsBefore.find((r) => r.category === 'PREMIUM');
    assert.ok(deluxe && premium);

    // Edit Deluxe room
    const editDeluxe = await apiFetch(`/admin/rooms/${deluxe.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        pricePerNight: deluxe.pricePerNight + 150,
        capacity: deluxe.capacity + 1,
        images: deluxe.images,
      },
    });
    assert.equal(editDeluxe.status, 200);
    assert.equal(editDeluxe.data.data.room.id, deluxe.id);
    assert.equal(editDeluxe.data.data.room.pricePerNight, deluxe.pricePerNight + 150);
    assert.equal(editDeluxe.data.data.room.capacity, deluxe.capacity + 1);

    // Edit Premium room
    const editPremium = await apiFetch(`/admin/rooms/${premium.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        pricePerNight: premium.pricePerNight + 250,
        capacity: premium.capacity,
        images: premium.images,
      },
    });
    assert.equal(editPremium.status, 200);
    assert.equal(editPremium.data.data.room.id, premium.id);
    assert.equal(editPremium.data.data.room.pricePerNight, premium.pricePerNight + 250);

    // Verify persistence & no duplicate rooms
    const listAfter = await apiFetch('/admin/rooms', { token: adminToken });
    assert.equal(listAfter.status, 200);
    assert.equal(listAfter.data.data.items.length, roomsBefore.length);

    // Restore original seeded values
    await apiFetch(`/admin/rooms/${deluxe.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { pricePerNight: deluxe.pricePerNight, capacity: deluxe.capacity },
    });
    await apiFetch(`/admin/rooms/${premium.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { pricePerNight: premium.pricePerNight, capacity: premium.capacity },
    });
  });
});
