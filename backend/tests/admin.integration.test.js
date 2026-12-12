const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const { connectDB } = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/modules/users/user.model');
const authService = require('../src/modules/auth/auth.service');

describe('Phase 12: Admin Backend RBAC & Overview Integration', () => {
  let server;
  let baseUrl;
  let userToken;
  let ownerToken;
  let adminToken;
  let targetUserId;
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
    const uEmail = `adm.user.${tag}@blackwood.test`;
    const oEmail = `adm.owner.${tag}@blackwood.test`;
    const aEmail = `adm.admin.${tag}@blackwood.test`;
    createdEmails.push(uEmail, oEmail, aEmail);

    const [u] = await User.create([
      { fullName: 'Adm Test User', email: uEmail, password: 'Password123', role: 'USER' },
      { fullName: 'Adm Test Owner', email: oEmail, password: 'Password123', role: 'HOTEL_OWNER' },
      { fullName: 'Adm Test Admin', email: aEmail, password: 'Password123', role: 'ADMIN' },
    ]);
    targetUserId = u._id.toString();

    userToken = (await authService.login({ email: uEmail, password: 'Password123' })).accessToken;
    ownerToken = (await authService.login({ email: oEmail, password: 'Password123' })).accessToken;
    adminToken = (await authService.login({ email: aEmail, password: 'Password123' })).accessToken;
  });

  after(async () => {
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

  it('blocks USER and HOTEL_OWNER from /admin/* and serves real KPIs + management to ADMIN', async () => {
    const userRes = await apiFetch('/admin/overview', { token: userToken });
    assert.equal(userRes.status, 403);

    const ownerRes = await apiFetch('/admin/overview', { token: ownerToken });
    assert.equal(ownerRes.status, 403);

    const overviewRes = await apiFetch('/admin/overview', { token: adminToken });
    assert.equal(overviewRes.status, 200);
    assert.equal(typeof overviewRes.data.data.kpis.totalUsers, 'number');
    assert.ok(Array.isArray(overviewRes.data.data.charts.bookingStatusDistribution));

    const usersRes = await apiFetch('/admin/users?role=USER&page=1&limit=10', { token: adminToken });
    assert.equal(usersRes.status, 200);
    assert.ok(usersRes.data.data.items.every((u) => u.password === undefined));

    const deactRes = await apiFetch(`/admin/users/${targetUserId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { isActive: false },
    });
    assert.equal(deactRes.status, 200);
    assert.equal(deactRes.data.data.user.isActive, false);

    const paymentsRes = await apiFetch('/admin/payments', { token: adminToken });
    assert.equal(paymentsRes.status, 200);

    const reviewsRes = await apiFetch('/admin/reviews', { token: adminToken });
    assert.equal(reviewsRes.status, 200);
  });
});
