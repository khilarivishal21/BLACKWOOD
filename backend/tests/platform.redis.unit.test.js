const { describe, it, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');

const {
  setRedisClient,
  resetRedisClient,
  checkRedisHealth,
  sanitizeRedisError,
} = require('../src/config/redis');
const cacheService = require('../src/services/cache/cache.service');
const { createRateLimiter } = require('../src/middleware/rateLimiter');
const { calculatePricing } = require('../src/modules/bookings/booking.service');

describe('Pre-Deployment: Dynamic Pricing, Redis Cache & Multi-Instance Rate Limiting', () => {
  afterEach(() => {
    resetRedisClient();
    cacheService.clearMemoryCache();
  });

  it('calculates pricing using dynamic taxRate and falls back to default 12%', () => {
    const def = calculatePricing(500, 2);
    assert.equal(def.subtotal, 1000);
    assert.equal(def.taxAmount, 120);
    assert.equal(def.totalAmount, 1120);

    const custom = calculatePricing(500, 2, 0.18);
    assert.equal(custom.subtotal, 1000);
    assert.equal(custom.taxAmount, 180);
    assert.equal(custom.totalAmount, 1180);
  });

  it('uses Redis for shared cache with TTL and falls back to memory on Redis failure', async () => {
    const store = new Map();
    const calls = [];

    setRedisClient({
      isReady: true,
      get: async (key) => store.get(key) || null,
      set: async (key, val, options) => {
        calls.push({ key, options });
        store.set(key, val);
        return 'OK';
      },
      del: async (key) => store.delete(key),
    });

    await cacheService.setJson('search:filters', { cities: ['Mumbai'] }, 120);
    assert.deepEqual(calls[0].options, { EX: 120 });

    const hit = await cacheService.getJson('search:filters');
    assert.deepEqual(hit, { cities: ['Mumbai'] });

    // Simulate Redis failure -> seamless in-memory fallback with TTL expiration
    setRedisClient({
      isReady: true,
      get: async () => {
        throw new Error('ECONNRESET');
      },
      set: async () => {
        throw new Error('ECONNRESET');
      },
    });

    await cacheService.setJson('fallback:key', { ok: true }, 1);
    assert.deepEqual(await cacheService.getJson('fallback:key'), { ok: true });

    await new Promise((r) => setTimeout(r, 1100));
    assert.equal(await cacheService.getJson('fallback:key'), null);
  });

  it('enforces shared rate limiting across two separate Express app instances', async () => {
    const sharedHits = new Map();
    const createSharedStore = () => ({
      increment: async (key) => {
        const count = (sharedHits.get(key) || 0) + 1;
        sharedHits.set(key, count);
        return { totalHits: count, resetTime: new Date(Date.now() + 60000) };
      },
      decrement: async (key) => {
        sharedHits.set(key, Math.max((sharedHits.get(key) || 1) - 1, 0));
      },
      resetKey: async (key) => {
        sharedHits.delete(key);
      },
    });

    const buildApp = () => {
      const a = express();
      a.use(
        createRateLimiter({
          windowMs: 60000,
          max: 3,
          message: 'Shared rate limit exceeded',
          store: createSharedStore(),
        })
      );
      a.get('/ping', (_req, res) => res.json({ ok: true }));
      return a;
    };

    const s1 = await new Promise((resolve) => {
      const srv = http.createServer(buildApp()).listen(0, '127.0.0.1', () => resolve(srv));
    });
    const s2 = await new Promise((resolve) => {
      const srv = http.createServer(buildApp()).listen(0, '127.0.0.1', () => resolve(srv));
    });

    try {
      const u1 = `http://127.0.0.1:${s1.address().port}/ping`;
      const u2 = `http://127.0.0.1:${s2.address().port}/ping`;

      // 2 requests to instance 1 + 1 request to instance 2 = 3 allowed
      assert.equal((await fetch(u1)).status, 200);
      assert.equal((await fetch(u1)).status, 200);
      assert.equal((await fetch(u2)).status, 200);

      // 4th request to instance 2 must be rejected with 429 because store is shared!
      const blocked = await fetch(u2);
      assert.equal(blocked.status, 429);
    } finally {
      await new Promise((r) => s1.close(r));
      await new Promise((r) => s2.close(r));
    }
  });

  it('sanitizes Redis credentials in error messages and reports Redis health accurately', async () => {
    const sanitized = sanitizeRedisError(
      'Failed connecting to rediss://default:supersecret123@redis-host.example.com:6379?password=abc'
    );
    assert.equal(sanitized.includes('supersecret123'), false);
    assert.equal(sanitized.includes('abc'), false);
    assert.equal(sanitized.includes('redis://***:***@'), true);

    setRedisClient({
      isReady: true,
      ping: async () => 'PONG',
    });
    const up = await checkRedisHealth();
    assert.equal(up.status, 'up');
    assert.equal(up.mode, 'redis');

    setRedisClient({
      isReady: true,
      ping: async () => {
        throw new Error('ETIMEDOUT');
      },
    });
    const degraded = await checkRedisHealth();
    assert.equal(degraded.status, 'degraded');
    assert.equal(degraded.mode, 'memory-fallback');
  });
});
