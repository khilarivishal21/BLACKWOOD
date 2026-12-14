const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const env = require('../src/config/env');
const { connectDB } = require('../src/config/db');
const app = require('../src/app');
const User = require('../src/modules/users/user.model');
const authService = require('../src/modules/auth/auth.service');
const { authenticate, authorize } = require('../src/middleware/auth.middleware');

describe('Phase 4: Authentication, Authorization & User Profile Integration', () => {
  let server;
  let baseUrl;
  const createdEmails = [];

  before(async () => {
    const conn = await connectDB();
    assert.equal(conn.connected, true, 'Must connect to MongoDB Atlas');

    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1`;
        resolve();
      });
    });
  });

  after(async () => {
    if (createdEmails.length > 0) {
      await User.deleteMany({ email: { $in: createdEmails } });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close();
  });

  const apiFetch = async (path, { method = 'GET', body, token, cookie } = {}) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (cookie) headers.Cookie = cookie;

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, headers: res.headers, data };
  };

  it('registers a customer with default CUSTOMER role, blocks admin registration, prevents duplicates, and hides password', async () => {
    const email = `auth.user.${Date.now()}@blackwood.test`;
    createdEmails.push(email);

    // Invalid input
    const badRes = await apiFetch('/auth/register', {
      method: 'POST',
      body: { name: 'A', email: 'bad', password: 'weak' },
    });
    assert.equal(badRes.status, 400);

    // Block public registration of ADMIN or RECEPTIONIST
    const blockedAdminReg = await apiFetch('/auth/register', {
      method: 'POST',
      body: {
        name: 'Blocked Admin',
        email: `blocked.${Date.now()}@blackwood.test`,
        password: 'Password123',
        role: 'ADMIN',
      },
    });
    assert.equal(blockedAdminReg.status, 403);

    // Valid customer registration
    const regRes = await apiFetch('/auth/register', {
      method: 'POST',
      body: {
        name: 'Vikram Oberoi',
        email,
        phone: '+91 9820011223',
        password: 'Password123',
      },
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.data.success, true);
    assert.equal(regRes.data.data.user.role, 'CUSTOMER');
    assert.equal(regRes.data.data.user.name, 'Vikram Oberoi');
    assert.equal(regRes.data.data.user.password, undefined);
    assert.ok(regRes.data.data.accessToken);
    assert.ok(regRes.data.data.refreshToken);
    assert.ok(regRes.headers.get('ratelimit-limit'));

    // Duplicate email
    const dupRes = await apiFetch('/auth/register', {
      method: 'POST',
      body: {
        fullName: 'Vikram Oberoi',
        email,
        password: 'Password123',
      },
    });
    assert.equal(dupRes.status, 409);
  });

  it('authenticates login, rejects invalid credentials, and validates JWT + refresh rotation + logout', async () => {
    const email = `auth.login.${Date.now()}@blackwood.test`;
    createdEmails.push(email);

    await apiFetch('/auth/register', {
      method: 'POST',
      body: { fullName: 'Elena Vance', email, password: 'Password123' },
    });

    // Wrong password
    const badLogin = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email, password: 'WrongPassword1' },
    });
    assert.equal(badLogin.status, 401);

    // Valid login
    const loginRes = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email, password: 'Password123' },
    });
    assert.equal(loginRes.status, 200);
    const { accessToken, refreshToken: rt1 } = loginRes.data.data;
    assert.ok(accessToken);
    assert.ok(rt1);
    assert.match(loginRes.headers.get('set-cookie') || '', /HttpOnly/i);

    // Protected route with valid, invalid, and expired JWT
    const meOk = await apiFetch('/users/me', { token: accessToken });
    assert.equal(meOk.status, 200);
    assert.equal(meOk.data.data.user.email, email);

    const meInvalid = await apiFetch('/users/me', { token: 'invalid.jwt.token' });
    assert.equal(meInvalid.status, 401);

    const expiredToken = jwt.sign(
      { sub: meOk.data.data.user.id, role: 'USER', type: 'access' },
      env.jwtAccessSecret,
      { expiresIn: -10 }
    );
    const meExpired = await apiFetch('/users/me', { token: expiredToken });
    assert.equal(meExpired.status, 401);

    // Refresh token rotation
    const ref1 = await apiFetch('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: rt1 },
    });
    assert.equal(ref1.status, 200);
    const rt2 = ref1.data.data.refreshToken;
    assert.notEqual(rt2, rt1);

    // Reusing old rt1 triggers reuse detection and revokes rt2 as well
    const reuseRes = await apiFetch('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: rt1 },
    });
    assert.equal(reuseRes.status, 401);

    const revokedRt2 = await apiFetch('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: rt2 },
    });
    assert.equal(revokedRt2.status, 401);

    // Re-login then logout revokes refresh token
    const login2 = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email, password: 'Password123' },
    });
    const rt3 = login2.data.data.refreshToken;
    const logoutRes = await apiFetch('/auth/logout', {
      method: 'POST',
      body: { refreshToken: rt3 },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await apiFetch('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: rt3 },
    });
    assert.equal(afterLogout.status, 401);
  });

  it('enforces role-based authorization for CUSTOMER, RECEPTIONIST, and ADMIN', async () => {
    const rbacApp = express();
    rbacApp.use(express.json());
    rbacApp.get('/admin-only', authenticate, authorize('ADMIN'), (_req, res) =>
      res.json({ ok: true })
    );
    rbacApp.get(
      '/desk-or-admin',
      authenticate,
      authorize('RECEPTIONIST', 'ADMIN'),
      (_req, res) => res.json({ ok: true })
    );

    const rbacServer = await new Promise((resolve) => {
      const s = rbacApp.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = rbacServer.address();
      const rbacUrl = `http://127.0.0.1:${port}`;
      const suffix = Date.now();

      const customerEmail = `rbac.customer.${suffix}@blackwood.test`;
      const receptionistEmail = `rbac.receptionist.${suffix}@blackwood.test`;
      const adminEmail = `rbac.admin.${suffix}@blackwood.test`;
      createdEmails.push(customerEmail, receptionistEmail, adminEmail);

      const cReg = await authService.register({
        name: 'Customer User',
        email: customerEmail,
        password: 'Password123',
      });
      const aUser = await User.create({
        name: 'Admin User',
        email: adminEmail,
        password: 'Password123',
        role: 'ADMIN',
      });
      const aLogin = await authService.login({ email: aUser.email, password: 'Password123' });

      // Customer cannot create receptionist
      const custCreateRec = await apiFetch('/admin/receptionists', {
        method: 'POST',
        token: cReg.accessToken,
        body: {
          name: 'Blocked Receptionist',
          email: receptionistEmail,
          password: 'Password123',
        },
      });
      assert.equal(custCreateRec.status, 403);

      // Admin creates receptionist
      const adminCreateRec = await apiFetch('/admin/receptionists', {
        method: 'POST',
        token: aLogin.accessToken,
        body: {
          name: 'Front Desk Staff',
          email: receptionistEmail,
          phone: '+91 9820011229',
          password: 'Password123',
        },
      });
      assert.equal(adminCreateRec.status, 201);
      assert.equal(adminCreateRec.data.data.receptionist.role, 'RECEPTIONIST');

      // Role-specific login checks
      const recWrongRole = await apiFetch('/auth/login/admin', {
        method: 'POST',
        body: { email: receptionistEmail, password: 'Password123' },
      });
      assert.equal(recWrongRole.status, 403);

      const recLogin = await apiFetch('/auth/login/receptionist', {
        method: 'POST',
        body: { email: receptionistEmail, password: 'Password123' },
      });
      assert.equal(recLogin.status, 200);
      assert.equal(recLogin.data.data.user.role, 'RECEPTIONIST');

      const custToAdmin = await fetch(`${rbacUrl}/admin-only`, {
        headers: { Authorization: `Bearer ${cReg.accessToken}` },
      });
      assert.equal(custToAdmin.status, 403);

      const recToDeskRoute = await fetch(`${rbacUrl}/desk-or-admin`, {
        headers: { Authorization: `Bearer ${recLogin.data.data.accessToken}` },
      });
      assert.equal(recToDeskRoute.status, 200);

      const recToAdminRoute = await fetch(`${rbacUrl}/admin-only`, {
        headers: { Authorization: `Bearer ${recLogin.data.data.accessToken}` },
      });
      assert.equal(recToAdminRoute.status, 403);

      const adminToAdminRoute = await fetch(`${rbacUrl}/admin-only`, {
        headers: { Authorization: `Bearer ${aLogin.accessToken}` },
      });
      assert.equal(adminToAdminRoute.status, 200);
    } finally {
      await new Promise((resolve) => rbacServer.close(resolve));
    }
  });

  it('supports profile updates, blocks role escalation, and handles password recovery', async () => {
    const email = `auth.profile.${Date.now()}@blackwood.test`;
    createdEmails.push(email);

    const reg = await apiFetch('/auth/register', {
      method: 'POST',
      body: { fullName: 'Aria Sterling', email, password: 'Password123' },
    });
    const token = reg.data.data.accessToken;

    // Prevent role escalation via profile update
    const escalate = await apiFetch('/users/me', {
      method: 'PATCH',
      token,
      body: { role: 'ADMIN' },
    });
    assert.equal(escalate.status, 400);

    // Valid profile update
    const updated = await apiFetch('/users/me', {
      method: 'PATCH',
      token,
      body: { fullName: 'Aria Blackwood', phone: '+44 20 7946 0958' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.data.user.fullName, 'Aria Blackwood');

    // Change password
    const chPass = await apiFetch('/users/me/password', {
      method: 'PATCH',
      token,
      body: { currentPassword: 'Password123', newPassword: 'NewPassword456' },
    });
    assert.equal(chPass.status, 200);

    // Forgot password endpoint hides token in HTTP response
    const forgotHttp = await apiFetch('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
    assert.equal(forgotHttp.status, 200);
    assert.equal(forgotHttp.data.data, undefined);

    // Service generates reset token; verify reset flow
    const { resetToken } = await authService.forgotPassword(email);
    assert.ok(resetToken);

    const badReset = await apiFetch('/auth/reset-password', {
      method: 'POST',
      body: { token: 'invalid-token', newPassword: 'ResetPassword789' },
    });
    assert.equal(badReset.status, 400);

    const goodReset = await apiFetch('/auth/reset-password', {
      method: 'POST',
      body: { token: resetToken, newPassword: 'ResetPassword789' },
    });
    assert.equal(goodReset.status, 200);

    const loginNew = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email, password: 'ResetPassword789' },
    });
    assert.equal(loginNew.status, 200);
  });
});
