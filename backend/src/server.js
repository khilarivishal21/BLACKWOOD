const app = require('./app');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { expireStalePendingBookings } = require('./modules/bookings/booking.service');

const startServer = async () => {
  await connectDB();

  const server = app.listen(env.port, () => {
    console.log(`BLACKWOOD server running in ${env.nodeEnv} mode on port ${env.port}`);
  });

  const expiryInterval = setInterval(() => {
    expireStalePendingBookings().catch((err) => {
      console.error(`Pending booking expiry sweep failed: ${err.message}`);
    });
  }, 60 * 1000);
  expiryInterval.unref();

  const shutdown = (signal) => {
    console.log(`${signal} received. Shutting down gracefully...`);
    clearInterval(expiryInterval);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

startServer();
