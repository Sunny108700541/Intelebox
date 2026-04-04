'use strict';

const TrackingService = require('../services/tracking.service');
const { TRACKING_PIXEL_BASE64 } = require('../utils/constants');

class TrackController {
  /**
   * GET /api/track/open/:trackingId
   * Called when the tracking pixel image is loaded by the email client.
   * Returns a 1x1 transparent GIF immediately and processes the event async.
   */
  async trackOpen(req, res) {
    console.log(`📡 [Controller] trackOpen called with ID: ${req.params.trackingId}`);
    const { trackingId } = req.params;
    const ip = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'] || '';

    // Respond immediately with transparent pixel to minimize latency
    res.set({
      'Content-Type': 'image/gif',
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      Pragma: 'no-cache',
      Expires: '0',
    });
    res.send(Buffer.from(TRACKING_PIXEL_BASE64, 'base64'));

    // Process event asynchronously — don't block the response
    setImmediate(() => {
      TrackingService.processOpenEvent({ trackingId, ip, userAgent }).catch((err) =>
        console.error('Open event processing error:', err)
      );
    });
  }

  /**
   * GET /api/track/click/:trackingId/:linkId
   * Redirects user to original URL and logs click event.
   */
  async trackClick(req, res) {
    const { trackingId, linkId } = req.params;
    const ip = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'] || '';

    try {
      const originalUrl = await TrackingService.processClickEvent({
        trackingId,
        linkId,
        ip,
        userAgent,
      });

      if (originalUrl) {
        return res.redirect(302, originalUrl);
      }

      // Fallback if URL not found
      return res.redirect(302, process.env.CLIENT_URL || 'http://localhost:3000');
    } catch (err) {
      console.error('Click tracking error:', err);
      return res.redirect(302, process.env.CLIENT_URL || 'http://localhost:3000');
    }
  }
}

module.exports = new TrackController();
