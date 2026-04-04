'use strict';

const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema(
  {
    ip: String,
    country: String,
    region: String,
    city: String,
    timezone: String,
    latitude: Number,
    longitude: Number,
  },
  { _id: false }
);

const deviceSchema = new mongoose.Schema(
  {
    userAgent: String,
    browser: String,
    os: String,
    deviceType: { type: String, enum: ['desktop', 'mobile', 'tablet', 'bot', 'unknown'] },
  },
  { _id: false }
);

const trackingEventSchema = new mongoose.Schema(
  {
    trackingId: { type: String, required: true, index: true },
    emailId: { type: mongoose.Schema.Types.ObjectId, ref: 'Email', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventType: { type: String, enum: ['open', 'click'], required: true },
    linkId: { type: String }, // populated only for click events
    originalUrl: { type: String }, // populated only for click events
    location: locationSchema,
    device: deviceSchema,
    isBot: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

trackingEventSchema.index({ emailId: 1, eventType: 1 });
trackingEventSchema.index({ userId: 1, timestamp: -1 });
trackingEventSchema.index({ trackingId: 1, eventType: 1 });

const TrackingEvent = mongoose.model('TrackingEvent', trackingEventSchema);
module.exports = TrackingEvent;
