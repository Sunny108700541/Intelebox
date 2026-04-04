'use strict';

const { createClient } = require('redis');

class RedisClient {
  constructor() {
    this.client = null;
  }

  get isConnected() {
    return this.client !== null;
  }

  async connect() {
    try {
      this.client = createClient({
        url: process.env.REDIS_URL || 'redis://localhost:6379',
        socket: {
          reconnectStrategy: false,       // ← don't auto-reconnect & spam logs
          connectTimeout: 5000,
        },
      });
      this.client.on('error', (err) => console.error('Redis error:', err.message));
      await this.client.connect();
      console.log('✅ Redis connected');
    } catch (err) {
      console.warn('⚠️  Redis unavailable (non-fatal):', err.message);
      this.client = null;
    }
  }

  async get(key) {
    if (!this.client) return null;
    try {
      return await this.client.get(key);
    } catch (err) {
      console.warn(`Redis GET error for ${key}:`, err.message);
      return null;
    }
  }

  async set(key, value, ttlSeconds = null) {
    if (!this.client) return null;
    try {
      if (ttlSeconds) return await this.client.setEx(key, ttlSeconds, value);
      return await this.client.set(key, value);
    } catch (err) {
      console.warn(`Redis SET error for ${key}:`, err.message);
      return null;
    }
  }

  async del(key) {
    if (!this.client) return null;
    try {
      return await this.client.del(key);
    } catch (err) {
      console.warn(`Redis DEL error for ${key}:`, err.message);
      return null;
    }
  }

  async incr(key) {
    if (!this.client) return null;
    try {
      return await this.client.incr(key);
    } catch (err) {
      console.warn(`Redis INCR error for ${key}:`, err.message);
      return null;
    }
  }

  async expire(key, seconds) {
    if (!this.client) return null;
    try {
      return await this.client.expire(key, seconds);
    } catch (err) {
      console.warn(`Redis EXPIRE error for ${key}:`, err.message);
      return null;
    }
  }

  async hSet(key, field, value) {
    if (!this.client) return null;
    try {
      return await this.client.hSet(key, field, value);
    } catch (err) {
      console.warn(`Redis HSET error for ${key}:`, err.message);
      return null;
    }
  }

  async hGetAll(key) {
    if (!this.client) return null;
    try {
      return await this.client.hGetAll(key);
    } catch (err) {
      console.warn(`Redis HGETALL error for ${key}:`, err.message);
      return {};
    }
  }
}

module.exports = new RedisClient();
