const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const { getDBStatus } = require('./config/db');
const ApiResponse = require('./utils/ApiResponse');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/users/user.routes');
const hotelRoutes = require('./modules/hotels/hotel.routes');
const bookingRoutes = require('./modules/bookings/booking.routes');

const app = express();

// Security & HTTP middleware
app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

if (env.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

// Health-check endpoint
app.get('/api/v1/health', (_req, res) => {
  const dbStatus = getDBStatus();
  const payload = {
    service: 'BLACKWOOD API',
    status: 'ok',
    environment: env.nodeEnv,
    database: dbStatus,
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };

  res.status(200).json(new ApiResponse(200, 'BLACKWOOD API is operational', payload));
});

// Phase 4 & Phase 5 routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/hotels', hotelRoutes);
app.use('/api/v1/bookings', bookingRoutes);

// 404 & centralized error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
