'use strict';

const BOT_PATTERNS = [
  /bot/i, /crawl/i, /spider/i, /slurp/i, /facebookexternalhit/i,
  /fetch/i, /lighthouse/i,
  /yahoo! slurp/i, /bingbot/i, /duckduckbot/i, /baidu/i, /yandex/i,
  /semrush/i, /ahrefsbot/i, /mj12bot/i, /dataprovider/i,
];

// Known data centre IP ranges that are commonly used by bots (simplified list)
const BOT_IP_PREFIXES = ['157.55.', '40.77.'];

class BotDetector {
  detect(userAgent = '', ip = '') {
    if (!userAgent) return true; // no UA is suspicious
    if (BOT_PATTERNS.some((re) => re.test(userAgent))) return true;
    if (BOT_IP_PREFIXES.some((prefix) => ip.startsWith(prefix))) return true;
    return false;
  }
}

module.exports = new BotDetector();
