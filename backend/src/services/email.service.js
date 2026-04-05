'use strict';

const { v4: uuidv4 } = require('uuid');
const cheerio = require('cheerio');
const Email = require('../models/Email');
const User = require('../models/User');

class EmailService {
  constructor() {
    // We now use Brevo API via HTTPS directly.
  }

  _generateTrackingId() {
    return uuidv4().replace(/-/g, '');
  }

  _generateLinkId() {
    return uuidv4().replace(/-/g, '').slice(0, 12);
  }

  _injectTracking(htmlBody, trackingId) {
    const $ = cheerio.load(htmlBody, { xmlMode: false });
    const trackedLinks = [];
    const baseUrl = process.env.API_BASE_URL || 'http://localhost:5000';

    $('a[href]').each((_i, el) => {
      const originalUrl = $(el).attr('href');
      if (!originalUrl || originalUrl.startsWith('mailto:') || originalUrl.startsWith('#')) return;

      const linkId = this._generateLinkId();
      const trackingUrl = `${baseUrl}/api/track/click/${trackingId}/${linkId}`;
      $(el).attr('href', trackingUrl);
      trackedLinks.push({ linkId, originalUrl, clickCount: 0 });
    });

    const pixelUrl = `${baseUrl}/api/track/open/${trackingId}`;
    const pixelHtml = `<img src="${pixelUrl}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;margin:0;padding:0;" />`;
    $('body').append(pixelHtml);

    return { modifiedHtml: $.html(), trackedLinks };
  }

  async sendTrackedEmail({ userId, senderEmail, recipientEmail, recipientName, subject, htmlBody, tags = [] }) {
    const trackingId = this._generateTrackingId();
    const { modifiedHtml, trackedLinks } = this._injectTracking(htmlBody, trackingId);

    console.log(`[EmailService] Injected tracking for ${trackingId}:`);
    console.log(` - Pixel URL: ${process.env.API_BASE_URL || 'http://localhost:5000'}/api/track/open/${trackingId}`);
    console.log(` - Tracked Links Count: ${trackedLinks.length}`);
    if (trackedLinks.length > 0) {
      trackedLinks.forEach(l => console.log(`   * ${l.linkId} -> ${l.originalUrl}`));
    }

    const emailRecord = await Email.create({
      trackingId,
      userId,
      subject,
      recipientEmail,
      recipientName,
      senderEmail,
      status: 'sent',
      trackedLinks,
      tags,
    });

    await User.findByIdAndUpdate(userId, { $inc: { emailsCount: 1 } });

    try {
      const apiKey = process.env.BREVO_API_KEY || process.env.SMTP_PASS;
      
      const payload = {
        sender: {
          name: "Team Intelebox",
          email: "sunnysinghchauhan082@gmail.com"
        },
        to: [
          {
            email: recipientEmail,
            name: recipientName || recipientEmail
          }
        ],
        replyTo: {
          email: senderEmail
        },
        subject: subject,
        htmlContent: modifiedHtml,
        headers: {
          'X-Tracking-ID': trackingId,
        }
      };

      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'api-key': apiKey,
          'content-type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Brevo API Error: ${JSON.stringify(errorData)}`);
      }

      await Email.findByIdAndUpdate(emailRecord._id, { status: 'delivered' });
      emailRecord.status = 'delivered';
    } catch (apiError) {
      await Email.findByIdAndUpdate(emailRecord._id, { status: 'failed' });
      emailRecord.status = 'failed';
      console.error('Brevo API send error:', apiError.message);
      throw apiError;
    }

    return { email: emailRecord, trackingId };
  }
}

module.exports = new EmailService();
