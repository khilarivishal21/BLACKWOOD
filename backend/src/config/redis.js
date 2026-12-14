const { createClient } = require('redis');
const env = require('./env');

let client = null;
let customClient = null;
let connectPromise = null;
let lastErrorLoggedAt = 0;

const sanitizeRedisError = (msg = '') =>
  String(msg)
    .replace(/rediss?:\/\/[^@\s]+@/gi, 'redis://***:***@')
    .replace(/(password|pass|auth|token)=([^&\s]+)/gi, '$1=***');

const setRedisClient = (mockClient) => {
  customClient = mockClient;
};

const resetRedisClient = () => {
  customClient = null;
};

const getConfiguredRedisUrl = () => process.env.REDIS_URL || env.redisUrl || '';

const getRedisClient = () => {
  if (customClient) {
    return customClient;
  }

  const redisUrl = getConfiguredRedisUrl();
  if (!redisUrl) {
    return null;
  }

  if (!client) {
    client = createClient({
      url: redisUrl,
      socket: {
        reconnectStrategy: (retries) => Math.min(retries * 500, 5000),
      },
    });

    client.on('error', (err) => {
      const now = Date.now();
      if (now - lastErrorLoggedAt > 15000) {
        lastErrorLoggedAt = now;
        console.warn(`Redis connection warning (fallback active): ${sanitizeRedisError(err.message)}`);
      }
    });

    client.on('ready', () => {
      console.log('Redis connected and ready.');
    });

    client.on('end', () => {
      connectPromise = null;
    });

    connectPromise = client.connect().catch(() => {
      // Handled gracefully by error listener & in-memory fallback
    });
  }

  return client;
};

const connectRedis = async () => {
  const c = getRedisClient();
  if (!c) {
    return null;
  }
  if (connectPromise) {
    await connectPromise;
  }
  return c;
};

const isRedisReady = () => {
  const c = customClient || client;
  if (!c) return false;
  if (typeof c.isReady === 'boolean') return c.isReady;
  return c.status === 'ready';
};

const getRedisStatus = () => {
  const configured = Boolean(customClient || getConfiguredRedisUrl());
  const connected = isRedisReady();
  return {
    configured,
    connected,
    status: !configured ? 'disabled' : connected ? 'connected' : 'disconnected',
    mode: connected ? 'redis' : 'memory-fallback',
  };
};

const checkRedisHealth = async () => {
  const base = getRedisStatus();
  if (!base.configured) {
    return { ...base, status: 'disabled', latencyMs: null };
  }

  const c = getRedisClient();
  if (!c || !base.connected) {
    return { ...base, status: 'degraded', latencyMs: null };
  }

  try {
    const start = Date.now();
    const pong = typeof c.ping === 'function' ? await c.ping() : 'PONG';
    return {
      ...base,
      status: pong === 'PONG' ? 'up' : 'degraded',
      latencyMs: Date.now() - start,
    };
  } catch {
    return {
      ...base,
      connected: false,
      status: 'degraded',
      mode: 'memory-fallback',
      latencyMs: null,
    };
  }
};

const closeRedis = async () => {
  if (client) {
    try {
      if (client.isOpen) {
        await client.quit();
      }
    } catch {
      try {
        await client.disconnect();
      } catch {
        // Ignore disconnect error on shutdown
      }
    } finally {
      client = null;
      connectPromise = null;
    }
  }
};

module.exports = {
  getRedisClient,
  connectRedis,
  isRedisReady,
  getRedisStatus,
  checkRedisHealth,
  closeRedis,
  setRedisClient,
  resetRedisClient,
  sanitizeRedisError,
};
