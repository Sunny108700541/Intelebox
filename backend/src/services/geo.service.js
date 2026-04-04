'use strict';

const axios = require('axios');
const RedisClient = require('../config/redis');

const PRIVATE_IP_RANGES = [
  /^127\./,
  /^192\.168\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^::1$/,
  /^localhost$/,
];

class GeoService {
  _isPrivateIP(ip) {
    return PRIVATE_IP_RANGES.some((re) => re.test(ip));
  }

  async lookup(ip) {
    if (!ip || this._isPrivateIP(ip)) {
      return { ip, country: 'Local', region: null, city: null, timezone: null };
    }

    const cacheKey = `geo:${ip}`;
    const cached = await RedisClient.get(cacheKey);
    if (cached) return JSON.parse(cached);

    try {
      const { data } = await axios.get(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city,timezone,lat,lon`, {
        timeout: 2000,
      });

      if (data.status !== 'success') throw new Error('Geo lookup failed');

      const result = {
        ip,
        country: data.country,
        region: data.regionName,
        city: data.city,
        timezone: data.timezone,
        latitude: data.lat,
        longitude: data.lon,
      };

      await RedisClient.set(cacheKey, JSON.stringify(result), 24 * 3600); // cache 24h
      return result;
    } catch {
      return { ip, country: null, region: null, city: null, timezone: null };
    }
  }
}

module.exports = new GeoService();
