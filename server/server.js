require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { validateEnv } = require('./config/env');
const app = require('./app');

const PORT = process.env.PORT || 5000;
let serverInstance = null;

const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down NammaFix server gracefully...`);
  try {
    if (serverInstance) {
      await new Promise((resolve) => serverInstance.close(resolve));
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(0);
  } catch (err) {
    console.error(`Error during graceful shutdown: ${err.message}`);
    process.exit(1);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

const startServer = async () => {
  try {
    validateEnv();
    await connectDB();
    serverInstance = app.listen(PORT, () => {
      console.log(`NammaFix server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error(`Server startup failed: ${error.message}`);
    process.exit(1);
  }
};

startServer();
