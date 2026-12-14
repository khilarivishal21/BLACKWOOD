const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../src/app');
const { connectDB } = require('../src/config/db');
const Booking = require('../src/modules/bookings/booking.model');
const Hotel = require('../src/modules/hotels/hotel.model');
const Invoice = require('../src/modules/invoices/invoice.model');
const Payment = require('../src/modules/payments/payment.model');
const Room = require('../src/modules/rooms/room.model');
const User = require('../src/modules/users/user.model');
const authService = require('../src/modules/auth/auth.service');

const futureDateUTC = (daysFromNow) => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysFromNow)
  );
};

describe('Phase 7: Hotel Billing, Invoice Generation & A4 PDF Integration', () => {
  let server;
  let baseUrl;
  let customer1;
  let customer2;
  let c1Token;
  let c2Token;
  let recToken;
  let adminToken;
  let hotel;
  let deluxeRoom;
  let premiumRoom;
  const createdBookingIds = [];
  const createdEmails = [];

  const apiFetch = async (path, { method = 'GET', token, body } = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/pdf')) {
      const buf = Buffer.from(await res.arrayBuffer());
      return { status: res.status, headers: res.headers, buffer: buf };
    }
    const data = await res.json();
    return { status: res.status, headers: res.headers, data };
  };

  before(async () => {
    const conn = await connectDB();
    assert.equal(conn.connected, true);

    server = await new Promise((resolve) => {
      const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

    const tag = Date.now();
    const e1 = `inv.c1.${tag}@blackwood.test`;
    const e2 = `inv.c2.${tag}@blackwood.test`;
    const er = `inv.rec.${tag}@blackwood.test`;
    const ea = `inv.adm.${tag}@blackwood.test`;
    createdEmails.push(e1, e2, er, ea);

    [customer1, customer2] = await User.create([
      { fullName: 'Invoice Customer One', email: e1, phone: '+91 9820001111', password: 'Password123', role: 'CUSTOMER' },
      { fullName: 'Invoice Customer Two', email: e2, phone: '+91 9820002222', password: 'Password123', role: 'CUSTOMER' },
      { fullName: 'Invoice Receptionist', email: er, password: 'Password123', role: 'RECEPTIONIST' },
      { fullName: 'Invoice Admin', email: ea, password: 'Password123', role: 'ADMIN' },
    ]);

    c1Token = (await authService.login({ email: e1, password: 'Password123' })).accessToken;
    c2Token = (await authService.login({ email: e2, password: 'Password123' })).accessToken;
    recToken = (await authService.login({ email: er, password: 'Password123' })).accessToken;
    adminToken = (await authService.login({ email: ea, password: 'Password123' })).accessToken;

    hotel = await Hotel.create({
      name: `BLACKWOOD Invoice Test ${tag}`,
      slug: `blackwood-inv-test-${tag}`,
      description: 'Test hotel for invoice generation verification.',
      address: { street: '18 Marine Drive', city: 'Mumbai', state: 'MH', country: 'India' },
      contactPhone: '+91 22 4890 7700',
      contactEmail: 'billing@blackwood.test',
      starRating: 5,
      approvalStatus: 'APPROVED',
      isActive: true,
    });

    deluxeRoom = await Room.create({
      hotelId: hotel._id,
      roomNumber: `INV-D-${tag}`,
      title: 'Deluxe Courtyard',
      type: 'DELUXE',
      description: 'Deluxe room for billing test.',
      pricePerNight: 4000,
      currency: 'INR',
      maxOccupancy: 2,
      status: 'AVAILABLE',
      isActive: true,
    });

    premiumRoom = await Room.create({
      hotelId: hotel._id,
      roomNumber: `INV-P-${tag}`,
      title: 'Premium Oceanfront',
      type: 'PREMIUM',
      description: 'Premium room for billing test.',
      pricePerNight: 6000,
      currency: 'INR',
      maxOccupancy: 3,
      status: 'AVAILABLE',
      isActive: true,
    });
  });

  after(async () => {
    if (createdBookingIds.length > 0) {
      await Invoice.deleteMany({ bookingId: { $in: createdBookingIds } });
      await Payment.deleteMany({ bookingId: { $in: createdBookingIds } });
      await Booking.deleteMany({ _id: { $in: createdBookingIds } });
    }
    if (deluxeRoom) await Room.deleteOne({ _id: deluxeRoom._id });
    if (premiumRoom) await Room.deleteOne({ _id: premiumRoom._id });
    if (hotel) await Hotel.deleteOne({ _id: hotel._id });
    if (createdEmails.length > 0) {
      await User.deleteMany({ email: { $in: createdEmails } });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
  });

  it('handles paid multi-night DELUXE invoice, duplicate prevention, price preservation, PDF download, and RBAC', async () => {
    // 3 nights @ 4000 = 12000 subtotal + 1440 tax = 13440 total
    const b1 = await Booking.create({
      bookingReference: `BW-INV-PAID-${Date.now()}`,
      userId: customer1._id,
      hotelId: hotel._id,
      roomId: deluxeRoom._id,
      checkInDate: futureDateUTC(10),
      checkOutDate: futureDateUTC(13),
      nights: 3,
      guestsCount: 2,
      pricePerNightSnapshot: 4000,
      taxAmount: 1440,
      totalAmount: 13440,
      currency: 'INR',
      status: 'CONFIRMED',
      paymentStatus: 'PAID',
      guestDetails: { fullName: customer1.fullName, email: customer1.email, phone: customer1.phone },
    });
    createdBookingIds.push(b1._id);

    await Payment.create({
      bookingId: b1._id,
      userId: customer1._id,
      amount: 13440,
      currency: 'INR',
      method: 'card',
      status: 'PAID',
      transactionId: `pay_inv_${Date.now()}`,
      paidAt: new Date(),
    });

    // Customer 1 generates invoice
    const res1 = await apiFetch(`/invoices/booking/${b1._id}`, { token: c1Token });
    assert.equal(res1.status, 200);
    const inv = res1.data.data.invoice;
    assert.ok(inv.invoiceNumber.startsWith('INV-'));
    assert.equal(inv.stay.nights, 3);
    assert.equal(inv.billing.subtotal, 12000);
    assert.equal(inv.billing.taxAmount, 1440);
    assert.equal(inv.billing.totalAmount, 13440);
    assert.equal(inv.billing.amountPaid, 13440);
    assert.equal(inv.billing.balanceDue, 0);
    assert.equal(inv.payment.paymentStatus, 'PAID');
    assert.equal(inv.invoiceStatus, 'PAID');
    assert.equal(inv.hotel.name, hotel.name);

    // Room price changes later -> historical invoice amount must stay 4000 / 13440
    await Room.updateOne({ _id: deluxeRoom._id }, { $set: { pricePerNight: 9999 } });

    // Duplicate call returns same invoiceNumber & id
    const resDup = await apiFetch(`/invoices/booking/${b1._id}`, { token: recToken });
    assert.equal(resDup.status, 200);
    assert.equal(resDup.data.data.invoice.id, inv.id);
    assert.equal(resDup.data.data.invoice.invoiceNumber, inv.invoiceNumber);
    assert.equal(resDup.data.data.invoice.billing.nightlyRate, 4000);

    // Customer 2 blocked (403)
    const forbidden = await apiFetch(`/invoices/booking/${b1._id}`, { token: c2Token });
    assert.equal(forbidden.status, 403);

    // Admin searches by invoiceNumber
    const searchRes = await apiFetch(`/invoices?search=${inv.invoiceNumber}`, { token: adminToken });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.data.items.length, 1);

    // PDF generation check (%PDF- header)
    const pdfRes = await apiFetch(`/invoices/${inv.id}/pdf`, { token: c1Token });
    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers.get('content-type'), /application\/pdf/);
    assert.equal(pdfRes.buffer.subarray(0, 5).toString('utf8'), '%PDF-');
  });

  it('handles pending, failed, partial payment, cancelled bookings, and invalid booking IDs', async () => {
    // 1. Failed payment on PREMIUM room -> never PAID
    const bFail = await Booking.create({
      bookingReference: `BW-INV-FAIL-${Date.now()}`,
      userId: customer1._id,
      hotelId: hotel._id,
      roomId: premiumRoom._id,
      checkInDate: futureDateUTC(15),
      checkOutDate: futureDateUTC(17),
      nights: 2,
      guestsCount: 2,
      pricePerNightSnapshot: 6000,
      taxAmount: 1440,
      totalAmount: 13440,
      currency: 'INR',
      status: 'PENDING',
      paymentStatus: 'FAILED',
    });
    createdBookingIds.push(bFail._id);

    await Payment.create({
      bookingId: bFail._id,
      userId: customer1._id,
      amount: 13440,
      currency: 'INR',
      method: 'card',
      status: 'FAILED',
      failureReason: 'Card declined',
    });

    const failInv = await apiFetch(`/invoices/booking/${bFail._id}`, { token: recToken });
    assert.equal(failInv.status, 200);
    assert.equal(failInv.data.data.invoice.payment.paymentStatus, 'FAILED');
    assert.equal(failInv.data.data.invoice.invoiceStatus, 'ISSUED');
    assert.equal(failInv.data.data.invoice.billing.amountPaid, 0);
    assert.equal(failInv.data.data.invoice.billing.balanceDue, 13440);

    // 2. Partial payment / partial refund
    const bPart = await Booking.create({
      bookingReference: `BW-INV-PART-${Date.now()}`,
      userId: customer2._id,
      hotelId: hotel._id,
      roomId: premiumRoom._id,
      checkInDate: futureDateUTC(20),
      checkOutDate: futureDateUTC(22),
      nights: 2,
      guestsCount: 2,
      pricePerNightSnapshot: 6000,
      taxAmount: 1440,
      totalAmount: 13440,
      currency: 'INR',
      status: 'CONFIRMED',
    });
    createdBookingIds.push(bPart._id);

    await Payment.create({
      bookingId: bPart._id,
      userId: customer2._id,
      amount: 13440,
      refundedAmount: 3440,
      currency: 'INR',
      method: 'upi',
      status: 'PARTIALLY_REFUNDED',
      transactionId: `pay_part_${Date.now()}`,
      paidAt: new Date(),
    });

    const partInv = await apiFetch(`/invoices/booking/${bPart._id}`, { token: adminToken });
    assert.equal(partInv.status, 200);
    assert.equal(partInv.data.data.invoice.billing.amountPaid, 10000);
    assert.equal(partInv.data.data.invoice.billing.balanceDue, 3440);
    assert.equal(partInv.data.data.invoice.invoiceStatus, 'PARTIALLY_PAID');

    // 3. Cancelled booking
    const bCancel = await Booking.create({
      bookingReference: `BW-INV-CANC-${Date.now()}`,
      userId: customer1._id,
      hotelId: hotel._id,
      roomId: deluxeRoom._id,
      checkInDate: futureDateUTC(25),
      checkOutDate: futureDateUTC(26),
      nights: 1,
      guestsCount: 1,
      pricePerNightSnapshot: 4000,
      taxAmount: 480,
      totalAmount: 4480,
      currency: 'INR',
      status: 'CANCELLED',
    });
    createdBookingIds.push(bCancel._id);

    const cancInv = await apiFetch(`/invoices/booking/${bCancel._id}`, { token: c1Token });
    assert.equal(cancInv.status, 200);
    assert.equal(cancInv.data.data.invoice.invoiceStatus, 'CANCELLED');

    // 4. Invalid booking reference returns 400 / 404 cleanly
    const badId = await apiFetch('/invoices/booking/invalid-id', { token: adminToken });
    assert.equal(badId.status, 400);
    const missingId = await apiFetch(`/invoices/booking/${new mongoose.Types.ObjectId()}`, {
      token: adminToken,
    });
    assert.equal(missingId.status, 404);
  });
});
