const { createClient } = require("redis");
require("dotenv").config({ quiet: true });

// Redis cache for data that rarely changes (e.g. the billamounts price list).
// Optional: if Redis isn't reachable, every call simply falls through to the loader,
// so the app keeps working, just without caching.
const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";
const RETRY_AFTER_MS = 30 * 1000;

let client = null;
let connecting = null;
let lastFailure = 0;

// Connected client, or null while Redis is down (retried at most every 30 seconds)
const getClient = async () => {
  if (client?.isReady) return client;
  if (connecting) return connecting;
  if (Date.now() - lastFailure < RETRY_AFTER_MS) return null;

  connecting = (async () => {
    try {
      const next = createClient({
        url: REDIS_URL,
        // Don't keep retrying in the background; the next request tries again
        socket: { connectTimeout: 2000, reconnectStrategy: false },
      });
      next.on("error", () => {}); // failures are handled where commands are called
      await next.connect();
      client = next;
      console.log("Redis connected");
      return client;
    } catch (error) {
      lastFailure = Date.now();
      console.error(`Redis unavailable (${error.message}); serving from the database`);
      client = null;
      return null;
    } finally {
      connecting = null;
    }
  })();
  return connecting;
};

// Returns the cached value for key; on a miss runs loader(), stores the result for
// ttlSeconds and returns it. Redis errors never fail the request.
const getOrSet = async (key, ttlSeconds, loader) => {
  const redis = await getClient();
  if (redis) {
    try {
      const cached = await redis.get(key);
      if (cached !== null) return JSON.parse(cached);
    } catch (error) {
      console.error(`Redis read failed for ${key}: ${error.message}`);
    }
  }
  const value = await loader();
  if (redis) {
    redis.setEx(key, ttlSeconds, JSON.stringify(value)).catch((error) => {
      console.error(`Redis write failed for ${key}: ${error.message}`);
    });
  }
  return value;
};

// Drops cached keys (e.g. after the data changes in the database)
const invalidate = async (...keys) => {
  const redis = await getClient();
  if (!redis || !keys.length) return;
  try {
    await redis.del(keys);
  } catch (error) {
    console.error(`Redis delete failed: ${error.message}`);
  }
};

module.exports = { getOrSet, invalidate };
