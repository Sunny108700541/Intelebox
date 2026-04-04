'use strict';

const AnalyticsService = require('../services/analytics.service');
const { AppError } = require('../utils/appError');

class AnalyticsController {
  async getSummary(req, res, next) {
    try {
      const data = await AnalyticsService.getUserSummary(req.user._id);
      res.json({ status: 'success', data });
    } catch (err) {
      next(err);
    }
  }

  async getEmailAnalytics(req, res, next) {
    try {
      const { emailId } = req.params;
      const data = await AnalyticsService.getEmailAnalytics(emailId, req.user._id);
      if (!data) return next(new AppError('Email not found', 404));
      res.json({ status: 'success', data });
    } catch (err) {
      next(err);
    }
  }

  async getEventTimeline(req, res, next) {
    try {
      const { emailId } = req.params;
      const { from, to } = req.query;
      const data = await AnalyticsService.getEventTimeline(emailId, req.user._id, { from, to });
      res.json({ status: 'success', data });
    } catch (err) {
      next(err);
    }
  }

  async getOpensByHour(req, res, next) {
    try {
      const data = await AnalyticsService.getOpensByHour(req.user._id);
      res.json({ status: 'success', data });
    } catch (err) {
      next(err);
    }
  }

  async getDeviceBreakdown(req, res, next) {
    try {
      const { emailId } = req.params;
      const data = await AnalyticsService.getDeviceBreakdown(emailId, req.user._id);
      res.json({ status: 'success', data });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AnalyticsController();
