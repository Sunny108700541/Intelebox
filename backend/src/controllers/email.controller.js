'use strict';

const EmailService = require('../services/email.service');
const Email = require('../models/Email');
const { AppError } = require('../utils/appError');

class EmailController {
  async sendEmail(req, res, next) {
    try {
      const { to, toName, subject, htmlBody, tags } = req.body;
      if (!to || !subject || !htmlBody)
        return next(new AppError('to, subject, and htmlBody are required', 400));

      const result = await EmailService.sendTrackedEmail({
        userId: req.user._id,
        senderEmail: req.user.email,
        recipientEmail: to,
        recipientName: toName,
        subject,
        htmlBody,
        tags,
      });

      res.status(201).json({ status: 'success', data: result });
    } catch (err) {
      next(err);
    }
  }

  async listEmails(req, res, next) {
    try {
      const { page = 1, limit = 20, status, search } = req.query;
      const skip = (Number(page) - 1) * Number(limit);

      const filter = { userId: req.user._id };
      if (status) filter.status = status;
      if (search) {
        filter.$or = [
          { subject: { $regex: search, $options: 'i' } },
          { recipientEmail: { $regex: search, $options: 'i' } },
        ];
      }

      const [emails, total] = await Promise.all([
        Email.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(Number(limit))
          .lean(),
        Email.countDocuments(filter),
      ]);

      res.json({
        status: 'success',
        data: {
          emails,
          pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / limit) },
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getEmail(req, res, next) {
    try {
      const email = await Email.findOne({ _id: req.params.id, userId: req.user._id }).lean();
      if (!email) return next(new AppError('Email not found', 404));
      res.json({ status: 'success', data: { email } });
    } catch (err) {
      next(err);
    }
  }

  async deleteEmail(req, res, next) {
    try {
      const result = await Email.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
      if (!result) return next(new AppError('Email not found', 404));
      res.json({ status: 'success', message: 'Email deleted' });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new EmailController();
