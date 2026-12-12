const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const {
  runInTransaction,
  isTransientTransactionError,
} = require('../src/utils/transaction');

describe('Transaction Utility & Retry Handling', () => {
  it('detects TransientTransactionError labels and WriteConflict codes', () => {
    const labeledErr = {
      hasErrorLabel: (label) => label === 'TransientTransactionError',
    };
    assert.equal(isTransientTransactionError(labeledErr), true);
    assert.equal(isTransientTransactionError({ code: 112, message: 'WriteConflict' }), true);
    assert.equal(isTransientTransactionError(new Error('Validation failed')), false);
  });

  it('retries transient WriteConflict errors and succeeds when conflict clears', async () => {
    const originalStartSession = mongoose.startSession;
    let calls = 0;

    mongoose.startSession = async () => ({
      withTransaction: async (fn) => {
        calls += 1;
        if (calls === 1) {
          const err = new Error('WriteConflict');
          err.code = 112;
          throw err;
        }
        await fn();
      },
      endSession: async () => {},
    });

    try {
      const result = await runInTransaction(async () => 'reserved');
      assert.equal(result, 'reserved');
      assert.equal(calls, 2);
    } finally {
      mongoose.startSession = originalStartSession;
    }
  });

  it('maps exhausted transient transaction errors to 409 Conflict', async () => {
    const originalStartSession = mongoose.startSession;

    mongoose.startSession = async () => ({
      withTransaction: async () => {
        const err = new Error('WriteConflict');
        err.code = 112;
        throw err;
      },
      endSession: async () => {},
    });

    try {
      await assert.rejects(
        () => runInTransaction(async () => 'never', { maxRetries: 1 }),
        (err) => err.statusCode === 409
      );
    } finally {
      mongoose.startSession = originalStartSession;
    }
  });
});
