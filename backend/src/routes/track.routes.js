'use strict';

const router = require('express').Router();
const TrackController = require('../controllers/track.controller');

// These are public endpoints — called by email clients and browser redirects.
// No auth middleware here; security is handled by opaque trackingIds.
router.get('/open/:trackingId', (req, res) => TrackController.trackOpen(req, res));
router.get('/click/:trackingId/:linkId', (req, res) => TrackController.trackClick(req, res));

module.exports = router;
