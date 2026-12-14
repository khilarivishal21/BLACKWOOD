const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const Room = require('../src/modules/rooms/room.model');
const User = require('../src/modules/users/user.model');
const Hotel = require('../src/modules/hotels/hotel.model');
const {
  SEED_HOTEL,
  SEED_ROOMS,
  SEED_USERS,
  seedDatabase,
  clearSeededData,
} = require('../src/scripts/seed');
const env = require('../src/config/env');

describe('BLACKWOOD Seeder Dataset & Safeguards', () => {
  it('defines exactly 15 valid unique rooms (10 DELUXE, 5 PREMIUM) with expected pricing', async () => {
    assert.equal(SEED_ROOMS.length, 15);
    const deluxe = SEED_ROOMS.filter((r) => r.type === 'DELUXE');
    const premium = SEED_ROOMS.filter((r) => r.type === 'PREMIUM');
    assert.equal(deluxe.length, 10);
    assert.equal(premium.length, 5);

    const uniqueNumbers = new Set(SEED_ROOMS.map((r) => r.roomNumber));
    assert.equal(uniqueNumbers.size, 15);

    for (const r of deluxe) {
      assert.ok(r.pricePerNight >= 3000 && r.pricePerNight <= 4500);
    }
    for (const r of premium) {
      assert.ok(r.pricePerNight >= 5000 && r.pricePerNight <= 7500);
    }

    const hotelDoc = new Hotel(SEED_HOTEL);
    await hotelDoc.validate();

    const oid = new mongoose.Types.ObjectId();
    for (const r of SEED_ROOMS) {
      const roomDoc = new Room({ ...r, hotelId: oid, currency: 'INR' });
      await roomDoc.validate();
    }
  });

  it('defines 5 CUSTOMER, 1 RECEPTIONIST, and 1 ADMIN user passing schema validation', async () => {
    assert.equal(SEED_USERS.length, 7);
    assert.equal(SEED_USERS.filter((u) => u.role === 'CUSTOMER').length, 5);
    assert.equal(SEED_USERS.filter((u) => u.role === 'RECEPTIONIST').length, 1);
    assert.equal(SEED_USERS.filter((u) => u.role === 'ADMIN').length, 1);

    const uniqueEmails = new Set(SEED_USERS.map((u) => u.email.toLowerCase()));
    assert.equal(uniqueEmails.size, 7);

    for (const u of SEED_USERS) {
      const userDoc = new User(u);
      await userDoc.validate();
    }
  });

  it('refuses seedDatabase and clearSeededData in production without --force', async () => {
    const prevEnv = env.nodeEnv;
    env.nodeEnv = 'production';
    try {
      await assert.rejects(() => seedDatabase(), /production/i);
      await assert.rejects(() => clearSeededData(false), /production/i);
    } finally {
      env.nodeEnv = prevEnv;
    }
  });
});
