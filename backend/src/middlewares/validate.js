'use strict';

const { AppError } = require('../utils/appError');

/**
 * Lightweight schema-based validator (no extra library needed).
 * Usage: validate(schema) returns a middleware.
 */
const validate = (schema) => (req, res, next) => {
  const { error } = schema(req.body);
  if (error) return next(new AppError(error, 400));
  next();
};

// ─── Schemas ──────────────────────────────────────────────────────────────────

const registerSchema = (body) => {
  const { name, email, password } = body;
  if (!name || name.trim().length < 2) return { error: 'Name must be at least 2 characters' };
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Valid email required' };
  if (!password || password.length < 8) return { error: 'Password must be at least 8 characters' };
  return {};
};

const loginSchema = (body) => {
  const { email, password } = body;
  if (!email) return { error: 'Email is required' };
  if (!password) return { error: 'Password is required' };
  return {};
};

const sendEmailSchema = (body) => {
  const { to, subject, htmlBody } = body;
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { error: 'Valid recipient email required' };
  if (!subject || subject.trim().length === 0) return { error: 'Subject is required' };
  if (!htmlBody || htmlBody.trim().length === 0) return { error: 'HTML body is required' };
  return {};
};

module.exports = {
  validate,
  schemas: { registerSchema, loginSchema, sendEmailSchema },
};
