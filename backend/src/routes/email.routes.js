'use strict';

const router = require('express').Router();
const EmailController = require('../controllers/email.controller');
const AuthMiddleware = require('../middlewares/auth.middleware');
const { validate, schemas } = require('../middlewares/validate');

router.use(AuthMiddleware.protect.bind(AuthMiddleware));

router.post('/send', validate(schemas.sendEmailSchema), (req, res, next) =>
  EmailController.sendEmail(req, res, next)
);
router.get('/', (req, res, next) => EmailController.listEmails(req, res, next));
router.get('/:id', (req, res, next) => EmailController.getEmail(req, res, next));
router.delete('/:id', (req, res, next) => EmailController.deleteEmail(req, res, next));

module.exports = router;
