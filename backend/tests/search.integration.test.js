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
const searchService = require('../src/modules/search/search.service');
const { generateBookingReference } = require('../src/utils/validators');

const futureDateISO = (daysFromNow) => {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

describe('Phase 10: Search & Availability Integration Tests', () => {
  let server;
  let baseUrl;
  let userToken;
  let ownerId;
  let userId;
  let hotelUdaipurId;
  let hotelGoaId;
  let inactiveHotelId;
  let uSuite1Id;
  let uDeluxe1Id;
  let gVilla1Id;
  const createdEmails = [];

  before(async () => {
    searchService.clearStaticCache();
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
    const uEmail = `srch.user.${tag}@blackwood.test`;
    const oEmail = `srch.owner.${tag}@blackwood.test`;
    createdEmails.push(uEmail, oEmail);

    const [user, owner] = await User.create([
      { fullName: 'Search Guest', email: uEmail, password: 'Password123', role: 'USER' },
      { fullName: 'Search Owner', email: oEmail, password: 'Password123', role: 'HOTEL_OWNER' },
    ]);
    userId = user._id;
    ownerId = owner._id;
    userToken = (await authService.login({ email: uEmail, password: 'Password123' })).accessToken;

    const [hUdaipur, hGoa, hInactive] = await Hotel.create([
      {
        ownerId,
        name: `Blackwood Udaipur Palace ${tag}`,
        slug: `bw-udaipur-palace-${tag}`,
        description: 'Royal lakeside heritage hotel with spa and private boat.',
        category: 'HERITAGE',
        address: { street: '1 Lake Rd', city: 'Udaipur', country: 'India' },
        starRating: 5,
        averageRating: 4.8,
        totalReviews: 25,
        amenities: ['Spa', 'Infinity Pool', 'Concierge'],
        images: ['https://cdn.blackwood.example/udaipur.jpg'],
        approvalStatus: 'APPROVED',
        isActive: true,
      },
      {
        ownerId,
        name: `Blackwood Goa Retreat ${tag}`,
        slug: `bw-goa-retreat-${tag}`,
        description: 'Beachfront luxury resort with private cabanas.',
        category: 'RESORT',
        address: { street: '9 Beach Rd', city: 'Goa', country: 'India' },
        starRating: 4,
        averageRating: 4.2,
        totalReviews: 10,
        amenities: ['Beach Access', 'Spa'],
        images: ['https://cdn.blackwood.example/goa.jpg'],
        approvalStatus: 'APPROVED',
        isActive: true,
      },
      {
        ownerId,
        name: `Blackwood Hidden ${tag}`,
        slug: `bw-hidden-${tag}`,
        description: 'Inactive hotel that must never appear in search.',
        category: 'LUXURY',
        address: { street: '5 Secret Rd', city: 'Udaipur', country: 'India' },
        starRating: 5,
        approvalStatus: 'APPROVED',
        isActive: false,
      },
    ]);

    hotelUdaipurId = hUdaipur._id.toString();
    hotelGoaId = hGoa._id.toString();
    inactiveHotelId = hInactive._id.toString();

    const [uSuite1, uDeluxe1, uInactiveRoom, gVilla1] = await Room.create([
      {
        hotelId: hotelUdaipurId,
        roomNumber: 'U-101',
        title: 'Royal Lake Suite',
        type: 'SUITE',
        description: 'Suite with lake view.',
        pricePerNight: 900,
        maxOccupancy: 4,
        status: 'AVAILABLE',
        isActive: true,
      },
      {
        hotelId: hotelUdaipurId,
        roomNumber: 'U-102',
        title: 'Palace Deluxe',
        type: 'DELUXE',
        description: 'Deluxe room.',
        pricePerNight: 500,
        maxOccupancy: 2,
        status: 'AVAILABLE',
        isActive: true,
      },
      {
        hotelId: hotelUdaipurId,
        roomNumber: 'U-103',
        title: 'Inactive Room',
        type: 'STANDARD',
        description: 'Under maintenance.',
        pricePerNight: 200,
        maxOccupancy: 2,
        status: 'MAINTENANCE',
        isActive: false,
      },
      {
        hotelId: hotelGoaId,
        roomNumber: 'G-101',
        title: 'Ocean Villa',
        type: 'SUITE',
        description: 'Private villa.',
        pricePerNight: 700,
        maxOccupancy: 3,
        status: 'AVAILABLE',
        isActive: true,
      },
    ]);

    uSuite1Id = uSuite1._id.toString();
    uDeluxe1Id = uDeluxe1._id.toString();
    gVilla1Id = gVilla1._id.toString();
  });

  after(async () => {
    const hIds = [hotelUdaipurId, hotelGoaId, inactiveHotelId].filter(Boolean);
    if (hIds.length > 0) {
      await Booking.deleteMany({ hotelId: { $in: hIds } });
      await Room.deleteMany({ hotelId: { $in: hIds } });
      await Hotel.deleteMany({ _id: { $in: hIds } });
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

  it('supports city, name, price, rating, amenities, multi-filter, sorting, pagination, and static endpoints', async () => {
    // Search by city (excludes inactive hotel)
    const byCity = await apiFetch('/search/hotels?city=Udaipur');
    assert.equal(byCity.status, 200);
    assert.equal(byCity.data.data.items.length, 1);
    const uItem = byCity.data.data.items[0];
    assert.equal(uItem.id, hotelUdaipurId);
    assert.equal(uItem.ownerId, undefined);
    assert.equal(uItem.availableQuantity, 2); // excludes MAINTENANCE room
    assert.equal(uItem.minAvailablePrice, 500);
    assert.equal(uItem.maxAvailablePrice, 900);

    // Search by hotel name + amenities + rating + price
    const multiFilter = await apiFetch(
      '/search/hotels?q=Udaipur%20Palace&amenities=Spa,Concierge&rating=4.5&minPrice=400&maxPrice=950'
    );
    assert.equal(multiFilter.status, 200);
    assert.equal(multiFilter.data.data.items.length, 1);

    // Sorting price_asc vs price_desc
    const priceAsc = await apiFetch('/search/hotels?amenities=Spa&sort=price_asc&page=1&limit=2');
    assert.equal(priceAsc.status, 200);
    assert.equal(priceAsc.data.data.items[0].id, hotelUdaipurId); // minPrice 500 < Goa 700

    const priceDesc = await apiFetch('/search/hotels?amenities=Spa&sort=price_desc&page=1&limit=2');
    assert.equal(priceDesc.status, 200);
    assert.equal(priceDesc.data.data.items[0].id, hotelGoaId); // Goa minPrice 700 > Udaipur 500

    // Invalid search params rejected
    const badDates = await apiFetch('/search/hotels?checkIn=2027-05-10');
    assert.equal(badDates.status, 400);

    const badPrice = await apiFetch('/search/hotels?minPrice=1000&maxPrice=500');
    assert.equal(badPrice.status, 400);

    // Filters, popular destinations, suggestions, and hotel detail
    const filtersRes = await apiFetch('/search/filters');
    assert.equal(filtersRes.status, 200);
    assert.ok(filtersRes.data.data.cities.includes('Udaipur'));

    const popRes = await apiFetch('/search/popular-destinations');
    assert.equal(popRes.status, 200);
    assert.ok(popRes.data.data.items.length >= 1);

    const suggRes = await apiFetch('/search/suggestions?q=Udaipur');
    assert.equal(suggRes.status, 200);
    assert.ok(suggRes.data.data.cities.some((c) => c.city === 'Udaipur'));

    const detailRes = await apiFetch(`/search/hotels/${hotelUdaipurId}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.data.data.availability.availableQuantity, 2);
  });

  it('handles date-based availability, overlapping/cancelled/expired bookings, same-day turnover, and concurrent booking', async () => {
    const d1 = futureDateISO(15);
    const d2 = futureDateISO(17);
    const d3 = futureDateISO(19);

    // Confirm uSuite1Id for [d1, d2), uDeluxe1Id has a CANCELLED booking and an EXPIRED pending booking
    await Booking.create([
      {
        bookingReference: generateBookingReference(),
        userId,
        hotelId: hotelUdaipurId,
        roomId: uSuite1Id,
        checkInDate: new Date(`${d1}T00:00:00.000Z`),
        checkOutDate: new Date(`${d2}T00:00:00.000Z`),
        nights: 2,
        guestsCount: 2,
        pricePerNightSnapshot: 900,
        totalAmount: 1800,
        status: 'CONFIRMED',
      },
      {
        bookingReference: generateBookingReference(),
        userId,
        hotelId: hotelUdaipurId,
        roomId: uDeluxe1Id,
        checkInDate: new Date(`${d1}T00:00:00.000Z`),
        checkOutDate: new Date(`${d2}T00:00:00.000Z`),
        nights: 2,
        guestsCount: 2,
        pricePerNightSnapshot: 500,
        totalAmount: 1000,
        status: 'CANCELLED',
      },
      {
        bookingReference: generateBookingReference(),
        userId,
        hotelId: hotelUdaipurId,
        roomId: uDeluxe1Id,
        checkInDate: new Date(`${d1}T00:00:00.000Z`),
        checkOutDate: new Date(`${d2}T00:00:00.000Z`),
        nights: 2,
        guestsCount: 2,
        pricePerNightSnapshot: 500,
        totalAmount: 1000,
        status: 'PENDING',
        expiresAt: new Date(Date.now() - 60 * 1000), // expired hold!
      },
    ]);

    // For [d1, d2): uSuite1 is booked, uDeluxe1 is FREE (cancelled & expired holds don't block!)
    const avail1 = await apiFetch(
      `/search/availability?hotelId=${hotelUdaipurId}&checkIn=${d1}&checkOut=${d2}&adults=2`
    );
    assert.equal(avail1.status, 200);
    assert.equal(avail1.data.data.available, true);
    assert.equal(avail1.data.data.availableQuantity, 1);
    assert.deepEqual(avail1.data.data.unavailableRoomTypes, ['SUITE']);

    // Requesting 2 rooms for [d1, d2) -> unavailable (only 1 room left)
    const avail2Rooms = await apiFetch(
      `/search/availability?hotelId=${hotelUdaipurId}&checkIn=${d1}&checkOut=${d2}&rooms=2`
    );
    assert.equal(avail2Rooms.status, 200);
    assert.equal(avail2Rooms.data.data.available, false);

    // Same-day checkout (d2) and check-in (d2) -> both rooms available for [d2, d3)!
    const sameDay = await apiFetch(
      `/search/availability?hotelId=${hotelUdaipurId}&checkIn=${d2}&checkOut=${d3}&rooms=2`
    );
    assert.equal(sameDay.status, 200);
    assert.equal(sameDay.data.data.available, true);
    assert.equal(sameDay.data.data.availableQuantity, 2);

    // Concurrent booking attempts on Goa villa after search shows it available -> only 1 succeeds
    const goaSearch = await apiFetch(
      `/search/hotels?city=Goa&checkIn=${d1}&checkOut=${d2}&adults=2`
    );
    assert.equal(goaSearch.data.data.items.length, 1);

    const concurrent = await Promise.all([
      apiFetch('/bookings', {
        method: 'POST',
        token: userToken,
        body: { hotelId: hotelGoaId, roomId: gVilla1Id, checkInDate: d1, checkOutDate: d2, guestsCount: 2 },
      }),
      apiFetch('/bookings', {
        method: 'POST',
        token: userToken,
        body: { hotelId: hotelGoaId, roomId: gVilla1Id, checkInDate: d1, checkOutDate: d2, guestsCount: 2 },
      }),
    ]);

    assert.equal(concurrent.filter((r) => r.status === 201).length, 1);
    assert.equal(concurrent.filter((r) => r.status === 409).length, 1);

    // Goa hotel is now fully booked for [d1, d2) -> excluded from date search!
    const goaAfterBook = await apiFetch(
      `/search/hotels?city=Goa&checkIn=${d1}&checkOut=${d2}&adults=2`
    );
    assert.equal(goaAfterBook.data.data.items.length, 0);
  });
});
