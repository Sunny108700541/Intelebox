'use strict';

const Email = require('../models/Email');
const TrackingEvent = require('../models/TrackingEvent');
const RedisClient = require('../config/redis');
const KafkaProducer = require('../events/kafkaProducer');
const SocketManager = require('../events/socketManager');
const GeoService = require('./geo.service');
const BotDetector = require('../utils/botDetector');
const UAParser = require('ua-parser-js');

class TrackingService {
  _parseDevice(userAgent) {
    const parser = new UAParser(userAgent);
    const result = parser.getResult();
    const deviceType = result.device.type || 'desktop';
    return {
      userAgent,
      browser: result.browser.name || 'Unknown',
      os: result.os.name || 'Unknown',
      deviceType: ['mobile', 'tablet'].includes(deviceType) ? deviceType : 'desktop',
    };
  }

  /**
   * Full open-event pipeline:
   * 1. Check for duplicate opens within a short window (debounce)
   * 2. Bot detection
   * 3. Find email record
   * 4. Geo-locate IP
   * 5. Write event to DB
   * 6. Update email counters
   * 7. Publish to Kafka (or process inline)
   * 8. Emit WebSocket notification
   */
  async processOpenEvent({ trackingId, ip, userAgent }) {
    console.log(`[Tracking] Incoming OPEN request | ID: ${trackingId} | IP: ${ip}`);

    // Debounce: skip if same IP+trackingId opened within 30 seconds
    const dedupKey = `open:dedup:${trackingId}:${ip}`;
    const alreadySeen = await RedisClient.get(dedupKey);
    if (alreadySeen) {
      console.log(`[Tracking] Open DEBOUNCED for ID: ${trackingId}`);
      return;
    }
    await RedisClient.set(dedupKey, '1', 30);

    const isBot = BotDetector.detect(userAgent, ip);
    console.log(`[Tracking] Bot Detection: ${isBot} | UA: ${userAgent}`);

    const device = this._parseDevice(userAgent);
    const location = await GeoService.lookup(ip);

    const email = await Email.findOne({ trackingId }).lean();
    if (!email) {
      console.error(`[Tracking] ERROR: Email record not found for ID: ${trackingId}`);
      return;
    }

    console.log(`[Tracking] Found email: "${email.subject}" | To: ${email.recipientEmail}`);

    const event = await TrackingEvent.create({
      trackingId,
      emailId: email._id,
      userId: email.userId,
      eventType: 'open',
      location,
      device: { ...device, deviceType: isBot ? 'bot' : device.deviceType },
      isBot,
      timestamp: new Date(),
    });

    if (!isBot) {
      const updateFields = {
        $inc: { openCount: 1 },
        lastOpenedAt: new Date(),
      };
      if (!email.firstOpenedAt) updateFields.firstOpenedAt = new Date();

      await Email.findByIdAndUpdate(email._id, updateFields);

      const payload = { trackingId, emailId: email._id, subject: email.subject, timestamp: event.timestamp, location, device };

      const sent = await KafkaProducer.send('email.opened', { ...payload, userId: String(email.userId) });
      if (!sent) {
        // Fallback: direct WebSocket notification
        SocketManager.emitEmailOpened(String(email.userId), payload);
      }
    }
  }

  /**
   * Click-event pipeline. Returns the original URL to redirect to.
   */
  async processClickEvent({ trackingId, linkId, ip, userAgent }) {
    console.log(`[Tracking] Incoming CLICK request | ID: ${trackingId} | LinkId: ${linkId} | IP: ${ip}`);

    const email = await Email.findOne({ trackingId }).lean();
    if (!email) {
      console.error(`[Tracking] ERROR: Email not found for click tracking ID: ${trackingId}`);
      return null;
    }

    const trackedLink = email.trackedLinks.find((l) => l.linkId === linkId);
    if (!trackedLink) {
      console.error(`[Tracking] ERROR: LinkId ${linkId} not found in email ${email._id}`);
      return null;
    }

    console.log(`[Tracking] Link matched: ${trackedLink.originalUrl}`);

    const isBot = BotDetector.detect(userAgent, ip);
    const device = this._parseDevice(userAgent);
    const location = await GeoService.lookup(ip);

    await TrackingEvent.create({
      trackingId,
      emailId: email._id,
      userId: email.userId,
      eventType: 'click',
      linkId,
      originalUrl: trackedLink.originalUrl,
      location,
      device,
      isBot,
      timestamp: new Date(),
    });

    if (!isBot) {
      await Email.findOneAndUpdate(
        { trackingId, 'trackedLinks.linkId': linkId },
        {
          $inc: { clickCount: 1, 'trackedLinks.$.clickCount': 1 },
        }
      );

      const payload = {
        trackingId,
        emailId: email._id,
        subject: email.subject,
        linkId,
        originalUrl: trackedLink.originalUrl,
        timestamp: new Date(),
        location,
        device,
      };

      const sent = await KafkaProducer.send('email.clicked', { ...payload, userId: String(email.userId) });
      if (!sent) {
        SocketManager.emitLinkClicked(String(email.userId), payload);
      }
    }

    return trackedLink.originalUrl;
  }
}

module.exports = new TrackingService();
