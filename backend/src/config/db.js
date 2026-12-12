const mongoose = require('mongoose');
const env = require('./env');

const sanitizeErrorMessage = (message = '') =>
  String(message).replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***:***@');

mongoose.connection.on('error', (err) => {
  console.error(`MongoDB runtime error: ${sanitizeErrorMessage(err.message)}`);
});

mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected.');
});

const connectDB = async () => {
  if (!env.mongoUri) {
    console.error('MongoDB connection error: MONGO_URI is not configured.');
    return { connected: false, error: 'MONGO_URI is not configured.' };
  }

  try {
    const conn = await mongoose.connect(env.mongoUri, {
      dbName: 'blackwood',
      serverSelectionTimeoutMS: 10000,
    });

    let replicaSet = null;
    try {
      const hello = await conn.connection.db.admin().command({ hello: 1 });
      if (hello?.setName) {
        replicaSet = {
          name: hello.setName,
          primary: hello.primary || null,
          nodes: Array.isArray(hello.hosts) ? hello.hosts.length : 0,
          isWritablePrimary: Boolean(hello.isWritablePrimary),
        };
      }
    } catch {
      // Non-fatal: some restricted roles may not permit admin hello command
    }

    console.log(
      `MongoDB connected: ${conn.connection.host}/${conn.connection.name}` +
        (replicaSet ? ` (replica set: ${replicaSet.name}, nodes: ${replicaSet.nodes})` : '')
    );

    return {
      connected: true,
      host: conn.connection.host,
      name: conn.connection.name,
      replicaSet,
    };
  } catch (error) {
    const safeMessage = sanitizeErrorMessage(error.message);
    console.error(`MongoDB connection error: ${safeMessage}`);
    return { connected: false, error: safeMessage };
  }
};

const getDBStatus = () => {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
};

module.exports = { connectDB, getDBStatus };
