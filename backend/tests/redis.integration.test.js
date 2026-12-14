const { describe, it, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../src/app');
const { connectDB } = require('../src/config/db');
const { setRedisClient, resetRedisClient } = require('../src/config/redis');
const cacheService = require('../src/services/cache/cache.service');
const searchService = require('../src/modules/search/search.service');

describe('Redis Integration: Health Check, Search Cache & Fallback', () => {
  let server;
  let baseUrl;

  before(async () => {
    await connectDB();
    server = await new Promise((resolve) => {
      const s = http.createServer(app).listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
  });

  afterEach(async () => {
    resetRedisClient();
    await searchService.clearStaticCache();
    cacheService.clearMemoryCache();
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
  });

  it('reports Redis health on /health and /health/redis without exposing credentials', async () => {
    // 1. Disabled/fallback when REDIS_URL is unset
    const disabledRes = await fetch(`${baseUrl}/health`);
    assert.equal(disabledRes.status, 200);
    const disabledBody = await disabledRes.json();
    assert.equal(disabledBody.data.redis.mode, 'memory-fallback');
    assert.equal(JSON.stringify(disabledBody).includes('redis://'), false);

    // 2. Up when Redis client responds to PING
    setRedisClient({
      isReady: true,
      ping: async () => 'PONG',
    });
    const upRes = await fetch(`${baseUrl}/health/redis`);
    assert.equal(upRes.status, 200);
    const upBody = await upRes.json();
    assert.equal(upBody.data.status, 'up');
    assert.equal(upBody.data.connected, true);
    assert.equal(upBody.data.mode, 'redis');
    assert.equal(typeof upBody.data.latencyMs, 'number');

    // 3. Degraded fallback when Redis PING fails
    setRedisClient({
      isReady: true,
      ping: async () => {
        throw new Error('Redis unavailable');
      },
    });
    const degradedRes = await fetch(`${baseUrl}/health/redis`);
    assert.equal(degradedRes.status, 200);
    const degradedBody = await degradedRes.json();
    assert.equal(degradedBody.data.status, 'degraded');
    assert.equal(degradedBody.data.mode, 'memory-fallback');
  });

  it('caches search filters in Redis with TTL and falls back gracefully on Redis failure', async () => {
    const store = new Map();
    let setCalls = 0;

    setRedisClient({
      isReady: true,
      get: async (key) => store.get(key) || null,
      set: async (key, val, options) => {
        setCalls += 1;
        assert.ok(options && options.EX > 0);
        store.set(key, val);
        return 'OK';
      },
      del: async (key) => store.delete(key),
    });

    const first = await fetch(`${baseUrl}/search/filters`);
    assert.equal(first.status, 200);
    assert.equal(setCalls, 1);
    assert.ok(store.has('search:filters'));

    // Second request should hit Redis cache (no additional Redis set)
    const second = await fetch(`${baseUrl}/search/filters`);
    assert.equal(second.status, 200);
    assert.equal(setCalls, 1);

    // Simulate Redis outage -> search endpoint still responds 200 via fallback
    setRedisClient({
      isReady: true,
      get: async () => {
        throw new Error('ECONNREFUSED');
      },
      set: async () => {
        throw new Error('ECONNREFUSED');
      },
    });
    const fallbackRes = await fetch(`${baseUrl}/search/popular-destinations`);
    assert.equal(fallbackRes.status, 200);
  });
});
