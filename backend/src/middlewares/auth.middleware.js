'use strict';

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const RedisClient = require('../config/redis');
const { AppError } = require('../utils/appError');

class AuthMiddleware {
  async protect(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer '))
        return next(new AppError('No token provided', 401));

      const token = authHeader.split(' ')[1];

      // Check blacklist
      const isBlacklisted = await RedisClient.get(`blacklist:${token}`);
      if (isBlacklisted) return next(new AppError('Token has been revoked', 401));

      let decoded;
      try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
      } catch {
        return next(new AppError('Invalid or expired token', 401));
      }

      const user = await User.findById(decoded.sub);
      if (!user) return next(new AppError('User no longer exists', 401));
      if (!user.isActive) return next(new AppError('Account is deactivated', 403));

      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AuthMiddleware();
