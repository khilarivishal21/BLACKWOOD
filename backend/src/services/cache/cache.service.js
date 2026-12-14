const { getRedisClient, isRedisReady } = require('../../config/redis');

const memoryFallback = new Map();

const getJson = async (key) => {
  const redis = getRedisClient();
  if (redis && isRedisReady()) {
    try {
      const raw = await redis.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      // Fall back to in-memory cache if Redis command fails
    }
  }

  const entry = memoryFallback.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryFallback.delete(key);
    return null;
  }
  return entry.value;
};

const setJson = async (key, value, ttlSeconds = 300) => {
  const ttl = Math.max(parseInt(ttlSeconds, 10) || 300, 1);
  const redis = getRedisClient();

  if (redis && isRedisReady()) {
    try {
      await redis.set(key, JSON.stringify(value), { EX: ttl });
      return true;
    } catch {
      // Fall back to in-memory cache
    }
  }

  memoryFallback.set(key, {
    value,
    expiresAt: Date.now() + ttl * 1000,
  });
  return true;
};

const del = async (key) => {
  memoryFallback.delete(key);
  const redis = getRedisClient();
  if (redis && isRedisReady()) {
    try {
      await redis.del(key);
    } catch {
      // Ignore Redis delete failure during fallback
    }
  }
};

const clearMemoryCache = () => {
  memoryFallback.clear();
};

module.exports = {
  getJson,
  setJson,
  del,
  clearMemoryCache,
};
