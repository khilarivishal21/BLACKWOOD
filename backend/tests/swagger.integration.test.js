const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');

describe('Swagger / OpenAPI Documentation', () => {
  let server;
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('serves Swagger UI at /api-docs/ and valid OpenAPI 3.0.3 JSON at /api-docs.json', async () => {
    const uiRes = await fetch(`${baseUrl}/api-docs/`);
    assert.equal(uiRes.status, 200);
    const html = await uiRes.text();
    assert.match(html, /BLACKWOOD API Documentation/);

    const jsonRes = await fetch(`${baseUrl}/api-docs.json`);
    assert.equal(jsonRes.status, 200);
    const spec = await jsonRes.json();

    assert.equal(spec.openapi, '3.0.3');
    assert.equal(spec.info.title, 'BLACKWOOD Hotel Reservation Platform');
    assert.equal(spec.components.securitySchemes.bearerAuth.type, 'http');
    assert.equal(spec.components.securitySchemes.bearerAuth.scheme, 'bearer');

    const paths = Object.keys(spec.paths);
    const operationCount = paths.reduce(
      (sum, p) => sum + Object.keys(spec.paths[p]).length,
      0
    );
    assert.equal(operationCount, 72);
    assert.ok(spec.paths['/health']);
    assert.ok(spec.paths['/auth/login']);
    assert.ok(spec.paths['/users/me']);
    assert.ok(spec.paths['/hotels']);
    assert.ok(spec.paths['/hotels/{hotelId}/rooms']);
    assert.ok(spec.paths['/bookings']);
    assert.ok(spec.paths['/bookings/history']);
    assert.ok(spec.paths['/bookings/{id}/status']);
    assert.ok(spec.paths['/bookings/hotel/{hotelId}']);
    assert.ok(spec.paths['/bookings/admin/all']);
    assert.ok(spec.paths['/bookings/{id}/admin-override']);
    assert.ok(spec.paths['/payments/create-order']);
    assert.ok(spec.paths['/payments/verify']);
    assert.ok(spec.paths['/payments/webhook']);
    assert.ok(spec.paths['/payments/{id}/refund']);
    assert.ok(spec.paths['/reviews']);
    assert.ok(spec.paths['/reviews/hotel/{hotelId}/summary']);
    assert.ok(spec.paths['/reviews/admin/{id}/moderate']);
    assert.ok(spec.paths['/search/hotels']);
    assert.ok(spec.paths['/search/availability']);
    assert.ok(spec.paths['/search/popular-destinations']);
    assert.ok(spec.paths['/admin/overview']);
    assert.ok(spec.paths['/admin/users']);
  });
});
