const mongoose = require('mongoose');
const ApiError = require('./ApiError');

const isTransientTransactionError = (err) => {
  if (!err) return false;
  if (typeof err.hasErrorLabel === 'function') {
    if (
      err.hasErrorLabel('TransientTransactionError') ||
      err.hasErrorLabel('UnknownTransactionCommitResult')
    ) {
      return true;
    }
  }
  return err.code === 112 || /WriteConflict/i.test(err.message || '');
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Executes a callback inside a MongoDB ACID transaction with snapshot isolation
 * and bounded retries for TransientTransactionError / WriteConflict.
 */
const runInTransaction = async (work, { maxRetries = 5 } = {}) => {
  let attempt = 0;

  while (true) {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(
        async () => {
          result = await work(session);
        },
        {
          readConcern: { level: 'snapshot' },
          writeConcern: { w: 'majority' },
        }
      );
      return result;
    } catch (err) {
      if (isTransientTransactionError(err) && attempt < maxRetries) {
        attempt += 1;
        const backoffMs = 25 + Math.floor(Math.random() * 50) * attempt;
        await sleep(backoffMs);
        continue;
      }

      if (isTransientTransactionError(err)) {
        throw new ApiError(
          409,
          'Could not complete reservation due to concurrent activity. Please try again.'
        );
      }

      throw err;
    } finally {
      await session.endSession();
    }
  }
};

module.exports = {
  runInTransaction,
  isTransientTransactionError,
};
