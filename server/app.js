const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const hpp = require('hpp');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const mongoose = require('mongoose');

const { isCloudinaryConfigured } = require('./config/cloudinary');
const { isMailConfigured, getMailProvider } = require('./config/env');
const authRoutes = require('./routes/authRoutes');
const complaintRoutes = require('./routes/complaintRoutes');
const adminRoutes = require('./routes/adminRoutes');
const publicRoutes = require('./routes/publicRoutes');
const sanitizeRequest = require('./middleware/sanitizeMiddleware');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');
const { sendResponse } = require('./utils/apiResponse');

const app = express();

// Trust first proxy (needed for accurate IP rate limiting behind Render/reverse proxies)
app.set('trust proxy', 1);

// Security headers & response compression
app.use(helmet());
app.use(compression());

// CORS restricted strictly to CLIENT_URL (supports comma-separated origins)
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((item) => item.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      const normalized = origin ? origin.replace(/\/+$/, '') : '';
      if (!origin || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      const corsError = new Error('Not allowed by CORS');
      corsError.statusCode = 403;
      return callback(corsError);
    },
    credentials: true,
  })
);

// Moderate rate limit across API routes (strict limits live in authRoutes)
const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 5000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many requests, please slow down and try again shortly.',
      data: null,
    });
  },
});
app.use('/api', apiRateLimiter);

// Body parsers with explicit size limit
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Sanitize against NoSQL operator injection and HTTP parameter pollution
app.use(sanitizeRequest);
app.use(hpp());

// Structured HTTP request logging (quiet during automated tests)
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// Health check reporting DB connectivity & feature flags
app.get('/api/health', (req, res) => {
  const readyState = mongoose.connection.readyState;
  const dbConnected = readyState === 1;
  const statusCode = dbConnected ? 200 : 503;

  return sendResponse(
    res,
    statusCode,
    dbConnected,
    dbConnected ? 'NammaFix API is healthy' : 'Database connection unavailable',
    {
      db: dbConnected ? 'connected' : 'disconnected',
      cloudinaryEnabled: isCloudinaryConfigured(),
      mailConfigured: isMailConfigured(),
      mailProvider: getMailProvider(),
    }
  );
});

// API Routes
app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/admin', adminRoutes);

// 404 & central error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
