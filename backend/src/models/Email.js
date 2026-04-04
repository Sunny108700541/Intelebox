'use strict';

const mongoose = require('mongoose');

const trackedLinkSchema = new mongoose.Schema(
  {
    linkId: { type: String, required: true },
    originalUrl: { type: String, required: true },
    clickCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const emailSchema = new mongoose.Schema(
  {
    trackingId: { type: String, required: true, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subject: { type: String, required: true, trim: true },
    recipientEmail: { type: String, required: true, lowercase: true },
    recipientName: { type: String, trim: true },
    senderEmail: { type: String, required: true },
    status: { type: String, enum: ['sent', 'delivered', 'failed', 'bounced'], default: 'sent' },
    openCount: { type: Number, default: 0 },
    clickCount: { type: Number, default: 0 },
    firstOpenedAt: { type: Date },
    lastOpenedAt: { type: Date },
    trackedLinks: [trackedLinkSchema],
    tags: [String],
    metadata: { type: Map, of: String },
  },
  { timestamps: true }
);

emailSchema.index({ userId: 1, createdAt: -1 });
emailSchema.index({ trackingId: 1, userId: 1 });
emailSchema.index({ recipientEmail: 1, userId: 1 });

const Email = mongoose.model('Email', emailSchema);
module.exports = Email;
