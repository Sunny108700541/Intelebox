'use strict';

const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');

const Database = require('./config/database');
const RedisClient = require('./config/redis');
const SocketManager = require('./events/socketManager');
const KafkaProducer = require('./events/kafkaProducer');

const authRoutes = require('./routes/auth.routes');
const emailRoutes = require('./routes/email.routes');
const trackRoutes = require('./routes/track.routes');
const analyticsRoutes = require('./routes/analytics.routes');

const errorHandler = require('./middlewares/errorHandler');
const { requestLogger } = require('./middlewares/logger');

class App {
  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.io = new Server(this.server, {
      cors: { origin: 'https://intelebox.vercel.app' || 'http://localhost:3000', methods: ['GET', 'POST'] },
    });
    this.port = process.env.PORT || 5000;
  }

  async initialize() {
    await Database.connect();
    await RedisClient.connect();
    await KafkaProducer.connect();

    SocketManager.initialize(this.io);

    this._applyMiddlewares();
    this._applyRoutes();
    this._applyErrorHandlers();
  }

  _applyMiddlewares() {
    // ── CORS must come first, before helmet, so preflight OPTIONS is handled ──
    const corsOptions = {
      origin:'https://intelebox.vercel.app' || 'http://localhost:3000',
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      exposedHeaders: ['Content-Range', 'X-Content-Range'],
      optionsSuccessStatus: 200, // some browsers (IE11) choke on 204
    };

    this.app.use(cors(corsOptions));
    this.app.options('*', cors(corsOptions)); // handle all preflight requests

    this.app.use(helmet({ contentSecurityPolicy: false }));
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));
    this.app.use(morgan('combined'));
    this.app.use(requestLogger);

    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 100,
      message: { error: 'Too many requests, please try again later.' },
      skip: (req) => req.path.startsWith('/api/track'),
    });
    this.app.use('/api/', limiter);

    const trackLimiter = rateLimit({
      windowMs: 1 * 60 * 1000,
      max: 500,
      message: { error: 'Rate limit exceeded.' },
    });
    this.app.use('/api/track', trackLimiter);
  }


  _applyRoutes() {
    // ── Public Tracking Route MUST come before routes with middleware ──
    this.app.use('/api/track', trackRoutes);

    this.app.use('/api/auth', authRoutes);
    this.app.use('/api/emails', emailRoutes);
    this.app.use('/api/analytics', analyticsRoutes);

    this.app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));
  }

  _applyErrorHandlers() {
    this.app.use(errorHandler);
  }

  async start() {
    await this.initialize();
    this.server.listen(this.port, '0.0.0.0', () => {
      console.log(`🚀 Server running on port ${this.port} (0.0.0.0)`);
    });
  }
}

module.exports = App;
