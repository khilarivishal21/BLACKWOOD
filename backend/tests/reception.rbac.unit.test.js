const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');

const { authorize } = require('../src/middleware/auth.middleware');
const errorHandler = require('../src/middleware/errorHandler');

describe('Receptionist vs Admin Backend RBAC Enforcement', () => {
  const buildRoleTestApp = (role) => {
    const app = express();
    app.use((req, _res, next) => {
      req.user = { id: '507f1f77bcf86cd799439011', role };
      next();
    });

    app.get('/reception/overview', authorize('RECEPTIONIST', 'ADMIN'), (_req, res) =>
      res.json({ ok: true })
    );
    app.patch('/reception/rooms/:id/status', authorize('RECEPTIONIST', 'ADMIN'), (_req, res) =>
      res.json({ ok: true })
    );
    app.post('/admin/rooms', authorize('ADMIN'), (_req, res) => res.json({ ok: true }));
    app.post('/admin/receptionists', authorize('ADMIN'), (_req, res) => res.json({ ok: true }));
    app.patch('/admin/settings', authorize('ADMIN'), (_req, res) => res.json({ ok: true }));
    app.post('/payments/:id/refund', authorize('ADMIN'), (_req, res) => res.json({ ok: true }));
    app.use(errorHandler);
    return app;
  };

  it('blocks CUSTOMER from reception and admin, and blocks RECEPTIONIST from admin/refunds/room CRUD', async () => {
    const customerSrv = await new Promise((r) => {
      const s = http.createServer(buildRoleTestApp('CUSTOMER')).listen(0, '127.0.0.1', () => r(s));
    });
    const receptionistSrv = await new Promise((r) => {
      const s = http
        .createServer(buildRoleTestApp('RECEPTIONIST'))
        .listen(0, '127.0.0.1', () => r(s));
    });
    const adminSrv = await new Promise((r) => {
      const s = http.createServer(buildRoleTestApp('ADMIN')).listen(0, '127.0.0.1', () => r(s));
    });

    try {
      const cUrl = `http://127.0.0.1:${customerSrv.address().port}`;
      const rUrl = `http://127.0.0.1:${receptionistSrv.address().port}`;
      const aUrl = `http://127.0.0.1:${adminSrv.address().port}`;

      // Customer blocked from reception & admin
      assert.equal((await fetch(`${cUrl}/reception/overview`)).status, 403);
      assert.equal((await fetch(`${cUrl}/admin/rooms`, { method: 'POST' })).status, 403);

      // Receptionist allowed in reception, blocked from admin room CRUD, receptionist creation, settings, refunds
      assert.equal((await fetch(`${rUrl}/reception/overview`)).status, 200);
      assert.equal(
        (await fetch(`${rUrl}/reception/rooms/1/status`, { method: 'PATCH' })).status,
        200
      );
      assert.equal((await fetch(`${rUrl}/admin/rooms`, { method: 'POST' })).status, 403);
      assert.equal((await fetch(`${rUrl}/admin/receptionists`, { method: 'POST' })).status, 403);
      assert.equal((await fetch(`${rUrl}/admin/settings`, { method: 'PATCH' })).status, 403);
      assert.equal((await fetch(`${rUrl}/payments/1/refund`, { method: 'POST' })).status, 403);

      // Admin allowed everywhere
      assert.equal((await fetch(`${aUrl}/admin/rooms`, { method: 'POST' })).status, 200);
      assert.equal((await fetch(`${aUrl}/admin/receptionists`, { method: 'POST' })).status, 200);
      assert.equal((await fetch(`${aUrl}/payments/1/refund`, { method: 'POST' })).status, 200);
    } finally {
      await Promise.all([
        new Promise((r) => customerSrv.close(r)),
        new Promise((r) => receptionistSrv.close(r)),
        new Promise((r) => adminSrv.close(r)),
      ]);
    }
  });
});
