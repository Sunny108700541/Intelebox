'use strict';

const mongoose = require('mongoose');

class Database {
  constructor() {
    this._connection = null;
  }

  async connect() {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/emailtracker';
    try {
      this._connection = await mongoose.connect(uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });
      console.log('✅ MongoDB connected');

      mongoose.connection.on('error', (err) => console.error('MongoDB error:', err));
      mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
    } catch (err) {
      console.error('MongoDB connection failed:', err.message);
      process.exit(1);
    }
  }

  async disconnect() {
    await mongoose.disconnect();
  }
}

module.exports = new Database();
