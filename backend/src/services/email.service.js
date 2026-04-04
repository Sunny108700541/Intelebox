'use strict';

const nodemailer = require('nodemailer');
const { v4: uuidv4 } = require('uuid');
const cheerio = require('cheerio');
const Email = require('../models/Email');
const User = require('../models/User');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  _generateTrackingId() {
    return uuidv4().replace(/-/g, '');
  }

  _generateLinkId() {
    return uuidv4().replace(/-/g, '').slice(0, 12);
  }

  /**
   * Rewrites all <a href> links in the HTML to tracked redirect URLs.
   * Returns the modified HTML and an array of tracked link objects.
   */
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

    // Inject tracking pixel as the last element before </body>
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

    // Save email record first (before sending, so we have it even if SMTP fails)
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
      await this.transporter.sendMail({
        from: `"EmailTracker" <${process.env.SMTP_USER}>`, // Gmail requires the authenticated address
        to: recipientName ? `"${recipientName}" <${recipientEmail}>` : recipientEmail,
        replyTo: senderEmail, // Replies should go to the actual sender
        subject,
        html: modifiedHtml,
        headers: {
          'X-Tracking-ID': trackingId,
        },
      });

      await Email.findByIdAndUpdate(emailRecord._id, { status: 'delivered' });
      emailRecord.status = 'delivered';
    } catch (smtpError) {
      await Email.findByIdAndUpdate(emailRecord._id, { status: 'failed' });
      emailRecord.status = 'failed';
      console.error('SMTP send error:', smtpError.message);
      throw smtpError;
    }

    return { email: emailRecord, trackingId };
  }
}

module.exports = new EmailService();
