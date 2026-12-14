const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const swaggerSpec = require('./config/swagger');
const { getDBStatus } = require('./config/db');
const { checkRedisHealth } = require('./config/redis');
const ApiResponse = require('./utils/ApiResponse');
const ApiError = require('./utils/ApiError');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { sanitizeNoSql } = require('./middleware/sanitize.middleware');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/users/user.routes');
const hotelRoutes = require('./modules/hotels/hotel.routes');
const roomRoutes = require('./modules/rooms/room.routes');
const singleHotelRoomRoutes = require('./modules/rooms/singleHotelRoom.routes');
const bookingRoutes = require('./modules/bookings/booking.routes');
const paymentRoutes = require('./modules/payments/payment.routes');
const invoiceRoutes = require('./modules/invoices/invoice.routes');
const reviewRoutes = require('./modules/reviews/review.routes');
const searchRoutes = require('./modules/search/search.routes');
const adminRoutes = require('./modules/admin/admin.routes');
const receptionRoutes = require('./modules/reception/reception.routes');

const app = express();

// Security & HTTP middleware
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin === env.clientUrl) {
        return callback(null, true);
      }
      return callback(new ApiError(403, 'Origin not allowed by CORS policy'));
    },
    credentials: true,
  })
);
app.use(cookieParser());
app.use(
  express.json({
    limit: '10kb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeNoSql);
app.use('/api/v1', apiRateLimiter);
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

if (env.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

// Health-check endpoint
app.get('/api/v1/health', async (_req, res) => {
  const dbStatus = getDBStatus();
  const redisStatus = await checkRedisHealth();
  const payload = {
    service: 'BLACKWOOD API',
    status: 'ok',
    environment: env.nodeEnv,
    database: dbStatus,
    redis: redisStatus,
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };

  res.status(200).json(new ApiResponse(200, 'BLACKWOOD API is operational', payload));
});

app.get('/api/v1/health/redis', async (_req, res) => {
  const redisStatus = await checkRedisHealth();
  res.status(200).json(new ApiResponse(200, 'Redis health status', redisStatus));
});

// API Documentation (Swagger / OpenAPI)
app.get('/api-docs.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    explorer: true,
    customSiteTitle: 'BLACKWOOD API Documentation',
    swaggerOptions: {
      persistAuthorization: true,
    },
  })
);

// Phase 4–6 routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/hotels/:hotelId/rooms', roomRoutes);
app.use('/api/v1/rooms', singleHotelRoomRoutes);
app.use('/api/v1/hotels', hotelRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/invoices', invoiceRoutes);
app.use('/api/v1/reviews', reviewRoutes);
app.use('/api/v1/search', searchRoutes);
app.use('/api/v1/reception', receptionRoutes);
app.use('/api/v1/admin', adminRoutes);

// 404 & centralized error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
