'use strict';

const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const RedisClient = require('../config/redis');
const { AppError } = require('../utils/appError');

class AuthController {
  _generateAccessToken(userId) {
    const id = userId.toString();
    console.log(`Generating access token for: ${id}`);
    return jwt.sign({ sub: id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    });
  }

  _generateRefreshToken() {
    return crypto.randomBytes(64).toString('hex');
  }

  async register(req, res, next) {
    try {
      const { name, email, password } = req.body;
      if (!name || !email || !password)
        return next(new AppError('Name, email and password are required', 400));

      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) return next(new AppError('Email already registered', 409));

      console.log('Attempting to create user...');
      const user = await User.create({ name, email, password });
      console.log(`User created successfully: ${user._id}`);

      console.log('Generating access token...');
      const accessToken = this._generateAccessToken(user._id);
      
      console.log('Generating refresh token...');
      const refreshToken = this._generateRefreshToken();
      const refreshHash = await bcrypt.hash(refreshToken, 10);

      console.log('Saving refresh token hash to user...');
      user.refreshTokenHash = refreshHash;
      await user.save({ validateBeforeSave: false });

      console.log('Updating Redis...');
      await RedisClient.set(`refresh:${user._id}`, refreshHash, 7 * 24 * 3600);

      console.log('Register process complete, sending response');
      res.status(201).json({
        status: 'success',
        data: { user: user.toSafeObject(), accessToken, refreshToken },
      });
    } catch (err) {
      console.error('CRITICAL REGISTER ERROR:', err);
      next(err);
    }
  }

  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      if (!email || !password) return next(new AppError('Email and password are required', 400));

      console.log(`Login attempt for: ${email}`);
      const user = await User.findOne({ email: email.toLowerCase() }).select('+password +refreshTokenHash');
      if (!user || !(await user.comparePassword(password))) {
        console.warn('Invalid login credentials');
        return next(new AppError('Invalid credentials', 401));
      }

      if (!user.isActive) {
        console.warn(`User account is deactivated: ${user._id}`);
        return next(new AppError('Account is deactivated', 403));
      }

      console.log('Generating tokens for login...');
      const accessToken = this._generateAccessToken(user._id);
      const refreshToken = this._generateRefreshToken();
      const refreshHash = await bcrypt.hash(refreshToken, 10);

      console.log('Updating user session data...');
      user.refreshTokenHash = refreshHash;
      user.lastLoginAt = new Date();
      await user.save({ validateBeforeSave: false });

      console.log('Updating Redis with login session...');
      await RedisClient.set(`refresh:${user._id}`, refreshHash, 7 * 24 * 3600);

      console.log('Login successful, sending response');
      res.json({
        status: 'success',
        data: { user: user.toSafeObject(), accessToken, refreshToken },
      });
    } catch (err) {
      console.error('CRITICAL LOGIN ERROR:', err);
      next(err);
    }
  }

  async refreshToken(req, res, next) {
    try {
      const { refreshToken, userId } = req.body;
      if (!refreshToken || !userId) return next(new AppError('Refresh token and userId required', 400));

      const cachedHash = await RedisClient.get(`refresh:${userId}`);
      if (!cachedHash) return next(new AppError('Session expired', 401));

      const isValid = await bcrypt.compare(refreshToken, cachedHash);
      if (!isValid) return next(new AppError('Invalid refresh token', 401));

      const newAccessToken = this._generateAccessToken(userId);
      const newRefreshToken = this._generateRefreshToken();
      const newRefreshHash = await bcrypt.hash(newRefreshToken, 10);

      await User.findByIdAndUpdate(userId, { refreshTokenHash: newRefreshHash });
      await RedisClient.set(`refresh:${userId}`, newRefreshHash, 7 * 24 * 3600);

      res.json({
        status: 'success',
        data: { accessToken: newAccessToken, refreshToken: newRefreshToken },
      });
    } catch (err) {
      next(err);
    }
  }

  async logout(req, res, next) {
    try {
      const userId = req.user._id;
      await RedisClient.del(`refresh:${userId}`);
      await User.findByIdAndUpdate(userId, { refreshTokenHash: null });

      // Blacklist the current access token until it naturally expires
      const token = req.headers.authorization?.split(' ')[1];
      if (token) {
        const decoded = jwt.decode(token);
        const ttl = decoded?.exp - Math.floor(Date.now() / 1000);
        if (ttl > 0) await RedisClient.set(`blacklist:${token}`, '1', ttl);
      }

      res.json({ status: 'success', message: 'Logged out successfully' });
    } catch (err) {
      next(err);
    }
  }

  async getMe(req, res, next) {
    try {
      const user = await User.findById(req.user._id);
      if (!user) return next(new AppError('User not found', 404));
      res.json({ status: 'success', data: { user: user.toSafeObject() } });
    } catch (err) {
      next(err);
    }
  }

  async changePassword(req, res, next) {
    try {
      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || !newPassword)
        return next(new AppError('Current and new passwords required', 400));
      if (newPassword.length < 8)
        return next(new AppError('Password must be at least 8 characters', 400));

      const user = await User.findById(req.user._id).select('+password');
      if (!(await user.comparePassword(currentPassword)))
        return next(new AppError('Current password is incorrect', 401));

      user.password = newPassword;
      await user.save();

      // Invalidate all sessions
      await RedisClient.del(`refresh:${user._id}`);

      res.json({ status: 'success', message: 'Password updated successfully' });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AuthController();
