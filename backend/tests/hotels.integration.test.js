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
const authService = require('../src/modules/auth/auth.service');

describe('Phase 5: Hotel Management, RBAC, Approval & Search Integration', () => {
  let server;
  let baseUrl;
  const createdEmails = [];
  const createdHotelIds = [];
  const uploadedFiles = [];

  let userToken;
  let owner1Token;
  let owner1Id;
  let owner2Token;
  let adminToken;
  const originalProvider = process.env.STORAGE_PROVIDER;

  before(async () => {
    process.env.STORAGE_PROVIDER = 'local';
    const conn = await connectDB();
    assert.equal(conn.connected, true);

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1`;
        resolve();
      });
    });

    const suffix = Date.now();
    const uEmail = `hotel.user.${suffix}@blackwood.test`;
    const o1Email = `hotel.owner1.${suffix}@blackwood.test`;
    const o2Email = `hotel.owner2.${suffix}@blackwood.test`;
    const aEmail = `hotel.admin.${suffix}@blackwood.test`;
    createdEmails.push(uEmail, o1Email, o2Email, aEmail);

    await User.create([
      { fullName: 'Guest User', email: uEmail, password: 'Password123', role: 'USER' },
      { fullName: 'Owner One', email: o1Email, password: 'Password123', role: 'HOTEL_OWNER' },
      { fullName: 'Owner Two', email: o2Email, password: 'Password123', role: 'HOTEL_OWNER' },
      { fullName: 'Platform Admin', email: aEmail, password: 'Password123', role: 'ADMIN' },
    ]);

    const uLogin = await authService.login({ email: uEmail, password: 'Password123' });
    const o1Login = await authService.login({ email: o1Email, password: 'Password123' });
    const o2Login = await authService.login({ email: o2Email, password: 'Password123' });
    const aLogin = await authService.login({ email: aEmail, password: 'Password123' });

    userToken = uLogin.accessToken;
    owner1Token = o1Login.accessToken;
    owner1Id = o1Login.user.id;
    owner2Token = o2Login.accessToken;
    adminToken = aLogin.accessToken;
  });

  after(async () => {
    process.env.STORAGE_PROVIDER = originalProvider;
    if (createdHotelIds.length > 0) {
      await Hotel.deleteMany({ _id: { $in: createdHotelIds } });
    }
    if (createdEmails.length > 0) {
      await User.deleteMany({ email: { $in: createdEmails } });
    }
    for (const relPath of uploadedFiles) {
      const fullPath = path.resolve(__dirname, '..', relPath.replace(/^\//, ''));
      await fs.unlink(fullPath).catch(() => {});
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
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

  it('enforces HOTEL_OWNER creation, mass-assignment protection, and RBAC', async () => {
    const validPayload = {
      name: `The Blackwood Aurelia ${Date.now()}`,
      description: 'An ultra-luxury waterfront sanctuary with bespoke butler service.',
      category: 'LUXURY',
      address: {
        street: '10 Marine Drive',
        city: 'Mumbai',
        state: 'Maharashtra',
        country: 'India',
        postalCode: '400001',
      },
      latitude: 18.9432,
      longitude: 72.8235,
      contactNumber: '+91 22 6665 1000',
      email: 'concierge@aurelia.blackwood.test',
      starRating: 5,
      amenities: ['Infinity Pool', 'Spa', 'Butler Service'],
      facilities: ['Helipad', 'Fine Dining'],
      policies: { checkInTime: '15:00', checkOutTime: '11:00' },
    };

    // USER cannot register a hotel
    const userAttempt = await apiFetch('/hotels', {
      method: 'POST',
      token: userToken,
      body: validPayload,
    });
    assert.equal(userAttempt.status, 403);

    // Mass-assignment attempt (sending approvalStatus or ownerId) must fail
    const massAssign = await apiFetch('/hotels', {
      method: 'POST',
      token: owner1Token,
      body: { ...validPayload, approvalStatus: 'APPROVED' },
    });
    assert.equal(massAssign.status, 400);

    // Invalid input
    const badInput = await apiFetch('/hotels', {
      method: 'POST',
      token: owner1Token,
      body: { name: 'Ab', starRating: 9 },
    });
    assert.equal(badInput.status, 400);

    // Valid creation by HOTEL_OWNER
    const created = await apiFetch('/hotels', {
      method: 'POST',
      token: owner1Token,
      body: validPayload,
    });
    assert.equal(created.status, 201);
    const hotel = created.data.data.hotel;
    createdHotelIds.push(hotel.id);
    assert.equal(hotel.approvalStatus, 'PENDING');
    assert.equal(hotel.ownerId, owner1Id);
    assert.equal(hotel.location.latitude, 18.9432);

    // Public cannot view PENDING hotel
    const pubView = await apiFetch(`/hotels/${hotel.id}`);
    assert.equal(pubView.status, 404);

    // Owner can view own PENDING hotel
    const ownerView = await apiFetch(`/hotels/${hotel.id}`, { token: owner1Token });
    assert.equal(ownerView.status, 200);

    const ownerList = await apiFetch('/hotels/owner/me', { token: owner1Token });
    assert.equal(ownerList.status, 200);
    assert.ok(ownerList.data.data.items.some((h) => h.id === hotel.id));

    // Other owner cannot update or deactivate
    const otherUpdate = await apiFetch(`/hotels/${hotel.id}`, {
      method: 'PATCH',
      token: owner2Token,
      body: { name: 'Hijacked Name' },
    });
    assert.equal(otherUpdate.status, 403);

    // Owner cannot self-approve
    const selfApprove = await apiFetch(`/hotels/${hotel.id}/approval`, {
      method: 'PATCH',
      token: owner1Token,
      body: { status: 'APPROVED' },
    });
    assert.equal(selfApprove.status, 403);

    // Admin approves hotel
    const approved = await apiFetch(`/hotels/${hotel.id}/approval`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'APPROVED' },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.data.data.hotel.approvalStatus, 'APPROVED');

    // Public can now view hotel (and ownerId is not exposed)
    const pubApproved = await apiFetch(`/hotels/${hotel.id}`);
    assert.equal(pubApproved.status, 200);
    assert.equal(pubApproved.data.data.hotel.ownerId, undefined);
  });

  it('supports search, filtering, pagination, sorting, image upload, and deactivation', async () => {
    const tag = Date.now();
    const h1 = await apiFetch('/hotels', {
      method: 'POST',
      token: owner1Token,
      body: {
        name: `Blackwood Udaipur ${tag}`,
        description: 'Heritage lakefront palace with royal suites and private gardens.',
        category: 'HERITAGE',
        address: { street: '1 Lake Pichola', city: 'Udaipur', country: 'India' },
        starRating: 5,
        amenities: ['Spa', 'Lake View', 'Concierge'],
      },
    });
    const h2 = await apiFetch('/hotels', {
      method: 'POST',
      token: owner2Token,
      body: {
        name: `Blackwood Zurich ${tag}`,
        description: 'Minimalist alpine boutique hotel in central Zurich.',
        category: 'BOUTIQUE',
        address: { street: '22 Bahnhofstrasse', city: 'Zurich', country: 'Switzerland' },
        starRating: 4,
        amenities: ['Gym', 'Concierge'],
      },
    });
    const h1Id = h1.data.data.hotel.id;
    const h2Id = h2.data.data.hotel.id;
    createdHotelIds.push(h1Id, h2Id);

    // Approve h1, reject h2 first then approve
    await apiFetch(`/hotels/${h1Id}/approval`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'APPROVED' },
    });
    const rejRes = await apiFetch(`/hotels/${h2Id}/approval`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'REJECTED', rejectionReason: 'Incomplete documentation' },
    });
    assert.equal(rejRes.status, 200);
    assert.equal(rejRes.data.data.hotel.approvalStatus, 'REJECTED');

    await apiFetch(`/hotels/${h2Id}/approval`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'APPROVED' },
    });

    // Search & filter by city, category, amenities, minRating, pagination
    const searchRes = await apiFetch(
      `/hotels?city=Udaipur&category=HERITAGE&amenities=Spa,Lake%20View&minRating=5&page=1&limit=5&sortBy=starRating&order=desc`
    );
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.data.data.items.some((h) => h.id === h1Id));
    assert.equal(searchRes.data.data.items.some((h) => h.id === h2Id), false);
    assert.equal(searchRes.data.data.pagination.page, 1);

    // Upload image via multipart form-data
    const form = new FormData();
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    form.append('images', new Blob([pngBytes], { type: 'image/png' }), 'suite.png');

    const uploadRes = await fetch(`${baseUrl}/hotels/${h1Id}/images`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${owner1Token}` },
      body: form,
    });
    const uploadJson = await uploadRes.json();
    assert.equal(uploadRes.status, 200);
    assert.equal(uploadJson.data.uploaded.length, 1);
    uploadedFiles.push(uploadJson.data.uploaded[0].url);

    // Update hotel by owner
    const updRes = await apiFetch(`/hotels/${h1Id}`, {
      method: 'PATCH',
      token: owner1Token,
      body: { contactNumber: '+91 294 242 8800' },
    });
    assert.equal(updRes.status, 200);
    assert.equal(updRes.data.data.hotel.contactNumber, '+91 294 242 8800');

    // Deactivate hotel
    const delRes = await apiFetch(`/hotels/${h1Id}`, {
      method: 'DELETE',
      token: owner1Token,
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.data.data.hotel.isActive, false);

    // Deactivated hotel is no longer publicly discoverable
    const afterDeactivate = await apiFetch(`/hotels/${h1Id}`);
    assert.equal(afterDeactivate.status, 404);
  });
});
