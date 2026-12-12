const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const availabilityService = require('../src/services/availability/availability.service');

const oid = () => new mongoose.Types.ObjectId();

describe('Phase 10: Availability Engine Unit Tests', () => {
  it('validates half-open availability dates and rejects past or inverted ranges', () => {
    const valid = availabilityService.parseAvailabilityDates('2027-05-10', '2027-05-13');
    assert.equal(valid.nights, 3);
    assert.equal(valid.checkInDate.toISOString(), '2027-05-10T00:00:00.000Z');
    assert.equal(valid.checkOutDate.toISOString(), '2027-05-13T00:00:00.000Z');

    assert.throws(
      () => availabilityService.parseAvailabilityDates('2020-01-01', '2020-01-03'),
      (err) => err.statusCode === 400
    );
    assert.throws(
      () => availabilityService.parseAvailabilityDates('2027-05-10', '2027-05-10'),
      (err) => err.statusCode === 400
    );
  });

  it('calculates available quantities, room types, capacity, and unavailable types accurately', () => {
    const r1 = { _id: oid(), type: 'DELUXE', pricePerNight: 300, maxOccupancy: 2 };
    const r2 = { _id: oid(), type: 'DELUXE', pricePerNight: 350, maxOccupancy: 2 };
    const r3 = { _id: oid(), type: 'SUITE', pricePerNight: 800, maxOccupancy: 4 };

    const unavailableSet = new Set([r3._id.toString()]);

    const res = availabilityService.evaluateRoomsAvailability([r1, r2, r3], unavailableSet, {
      requiredRooms: 2,
      totalGuests: 4,
    });

    assert.equal(res.isBookable, true);
    assert.equal(res.availableQuantity, 2);
    assert.equal(res.minAvailablePrice, 300);
    assert.equal(res.maxAvailablePrice, 350);
    assert.deepEqual(res.unavailableRoomTypes, ['SUITE']);
    assert.equal(res.availableRoomTypes.length, 1);
    assert.equal(res.availableRoomTypes[0].availableQuantity, 2);

    // Fails capacity when 5 guests requested across 2 DELUXE rooms (max 4)
    const overCap = availabilityService.evaluateRoomsAvailability([r1, r2, r3], unavailableSet, {
      requiredRooms: 2,
      totalGuests: 5,
    });
    assert.equal(overCap.isBookable, false);
  });
});
