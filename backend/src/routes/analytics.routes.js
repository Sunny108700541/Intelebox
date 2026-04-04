'use strict';

const router = require('express').Router();
const AnalyticsController = require('../controllers/analytics.controller');
const AuthMiddleware = require('../middlewares/auth.middleware');

router.use(AuthMiddleware.protect.bind(AuthMiddleware));

router.get('/summary', (req, res, next) => AnalyticsController.getSummary(req, res, next));
router.get('/opens-by-hour', (req, res, next) => AnalyticsController.getOpensByHour(req, res, next));
router.get('/:emailId', (req, res, next) => AnalyticsController.getEmailAnalytics(req, res, next));
router.get('/:emailId/timeline', (req, res, next) => AnalyticsController.getEventTimeline(req, res, next));
router.get('/:emailId/devices', (req, res, next) => AnalyticsController.getDeviceBreakdown(req, res, next));

module.exports = router;
