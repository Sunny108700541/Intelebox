'use strict';

require('dotenv').config();
const App = require('./app');

const app = new App();

App.get("/health", (req, res) => {
    res.send("Working");
});

app.start().catch((err) => {
  console.error('Fatal error during startup:', err);
  process.exit(1);
});

process.on('SIGTERM', async () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  process.exit(0);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});
