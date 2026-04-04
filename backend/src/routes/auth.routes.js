'use strict';

const router = require('express').Router();
const AuthController = require('../controllers/auth.controller');
const AuthMiddleware = require('../middlewares/auth.middleware');
const { validate, schemas } = require('../middlewares/validate');

router.post('/register', validate(schemas.registerSchema), (req, res, next) =>
  AuthController.register(req, res, next)
);
router.post('/login', validate(schemas.loginSchema), (req, res, next) =>
  AuthController.login(req, res, next)
);
router.post('/refresh-token', (req, res, next) => AuthController.refreshToken(req, res, next));

// Protected
router.use(AuthMiddleware.protect.bind(AuthMiddleware));
router.post('/logout', (req, res, next) => AuthController.logout(req, res, next));
router.get('/me', (req, res, next) => AuthController.getMe(req, res, next));
router.patch('/change-password', (req, res, next) => AuthController.changePassword(req, res, next));

module.exports = router;
