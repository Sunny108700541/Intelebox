'use strict';

const mongoose = require('mongoose');
const Email = require('../models/Email');
const TrackingEvent = require('../models/TrackingEvent');
const RedisClient = require('../config/redis');

class AnalyticsService {
  async getUserSummary(userId) {
    const cacheKey = `analytics:summary:${userId}`;
    const cached = await RedisClient.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const uid = new mongoose.Types.ObjectId(userId);

    const [summary] = await Email.aggregate([
      { $match: { userId: uid } },
      {
        $group: {
          _id: null,
          totalEmails: { $sum: 1 },
          totalOpens: { $sum: '$openCount' },
          totalClicks: { $sum: '$clickCount' },
          uniqueRecipients: { $addToSet: '$recipientEmail' },
        },
      },
      {
        $project: {
          _id: 0,
          totalEmails: 1,
          totalOpens: 1,
          totalClicks: 1,
          uniqueRecipients: { $size: '$uniqueRecipients' },
          openRate: {
            $cond: [{ $eq: ['$totalEmails', 0] }, 0, { $divide: ['$totalOpens', '$totalEmails'] }],
          },
        },
      },
    ]);

    const result = summary || { totalEmails: 0, totalOpens: 0, totalClicks: 0, uniqueRecipients: 0, openRate: 0 };
    await RedisClient.set(cacheKey, JSON.stringify(result), 60); // cache 60 seconds
    return result;
  }

  async getEmailAnalytics(emailId, userId) {
    const email = await Email.findOne({ _id: emailId, userId }).lean();
    if (!email) return null;

    const events = await TrackingEvent.find({ emailId, isBot: false })
      .sort({ timestamp: -1 })
      .limit(100)
      .lean();

    const opens = events.filter((e) => e.eventType === 'open');
    const clicks = events.filter((e) => e.eventType === 'click');

    return { email, openEvents: opens, clickEvents: clicks };
  }

  async getEventTimeline(emailId, userId, { from, to } = {}) {
    const email = await Email.findOne({ _id: emailId, userId }).lean();
    if (!email) return null;

    const match = { emailId: new mongoose.Types.ObjectId(emailId), isBot: false };
    if (from || to) {
      match.timestamp = {};
      if (from) match.timestamp.$gte = new Date(from);
      if (to) match.timestamp.$lte = new Date(to);
    }

    const timeline = await TrackingEvent.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%dT%H:00:00.000Z', date: '$timestamp' } },
            eventType: '$eventType',
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.date': 1 } },
    ]);

    return timeline;
  }

  async getOpensByHour(userId) {
    const uid = new mongoose.Types.ObjectId(userId);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // last 30 days

    return TrackingEvent.aggregate([
      { $match: { userId: uid, eventType: 'open', isBot: false, timestamp: { $gte: since } } },
      {
        $group: {
          _id: { hour: { $hour: '$timestamp' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.hour': 1 } },
    ]);
  }

  async getDeviceBreakdown(emailId, userId) {
    const email = await Email.findOne({ _id: emailId, userId }).lean();
    if (!email) return null;

    return TrackingEvent.aggregate([
      { $match: { emailId: new mongoose.Types.ObjectId(emailId), isBot: false } },
      {
        $group: {
          _id: '$device.deviceType',
          count: { $sum: 1 },
        },
      },
    ]);
  }
}

module.exports = new AnalyticsService();
