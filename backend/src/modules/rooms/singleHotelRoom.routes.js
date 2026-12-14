const express = require('express');
const mongoose = require('mongoose');
const ApiError = require('../../utils/ApiError');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { ACTIVE_BOOKING_STATUSES, ROOM_TYPES } = require('../../utils/constants');
const { normalizeToUTCMidnight, calculateNights } = require('../../utils/validators');
const Booking = require('../bookings/booking.model');
const Hotel = require('../hotels/hotel.model');
const Room = require('./room.model');

const router = express.Router();

const formatPublicRoom = (room, isAvailable = true) => ({
  id: room._id.toString(),
  hotelId: room.hotelId ? room.hotelId.toString() : null,
  roomNumber: room.roomNumber,
  title: room.title,
  category: room.type,
  categoryLabel: room.type === 'PREMIUM' ? 'Premium Room' : 'Deluxe Room',
  type: room.type,
  description: room.description,
  pricePerNight: room.pricePerNight,
  currency: room.currency,
  capacity: room.maxOccupancy,
  maxOccupancy: room.maxOccupancy,
  bedConfiguration: room.bedConfiguration,
  sizeSqFt: room.sizeSqFt || null,
  amenities: room.amenities || [],
  images: (room.images || []).map((img) => img.url || img),
  status: room.status,
  isAvailable,
});

// GET /api/v1/rooms — Single-hotel public room listing & date availability search
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { category, guests, checkIn, checkOut } = req.query;

    const filter = { isActive: true, status: 'AVAILABLE' };
    if (category && category !== 'ALL') {
      const upper = String(category).toUpperCase();
      if (!ROOM_TYPES.includes(upper)) {
        throw new ApiError(400, 'Category must be DELUXE or PREMIUM');
      }
      filter.type = upper;
    }
    if (guests) {
      const minGuests = parseInt(guests, 10);
      if (!Number.isInteger(minGuests) || minGuests < 1 || minGuests > 12) {
        throw new ApiError(400, 'Guests must be an integer between 1 and 12');
      }
      filter.maxOccupancy = { $gte: minGuests };
    }

    let nights = 0;
    let unavailableRoomIds = new Set();

    if (checkIn || checkOut) {
      if (!checkIn || !checkOut) {
        throw new ApiError(400, 'Both checkIn and checkOut dates are required');
      }
      const checkInDate = normalizeToUTCMidnight(checkIn);
      const checkOutDate = normalizeToUTCMidnight(checkOut);
      if (!checkInDate || !checkOutDate || checkOutDate <= checkInDate) {
        throw new ApiError(400, 'Check-out date must be after check-in date');
      }
      nights = calculateNights(checkInDate, checkOutDate);

      const now = new Date();
      const overlappingBookings = await Booking.find({
        checkInDate: { $lt: checkOutDate },
        checkOutDate: { $gt: checkInDate },
        $or: [
          {
            status: { $in: ACTIVE_BOOKING_STATUSES.filter((s) => s.toUpperCase() !== 'PENDING') },
          },
          {
            status: { $in: ['PENDING', 'pending'] },
            $or: [{ expiresAt: { $gt: now } }, { expiresAt: { $exists: false } }],
          },
        ],
      }).select('roomId');

      unavailableRoomIds = new Set(overlappingBookings.map((b) => b.roomId.toString()));
    }

    const activeHotel = await Hotel.findOne({ isActive: true, approvalStatus: 'APPROVED' })
      .sort({ createdAt: 1 })
      .select('_id name');
    if (activeHotel) {
      filter.hotelId = activeHotel._id;
    }

    const rooms = await Room.find(filter).sort({ pricePerNight: 1, roomNumber: 1 });
    const items = rooms
      .map((r) => formatPublicRoom(r, !unavailableRoomIds.has(r._id.toString())))
      .filter((r) => (checkIn && checkOut ? r.isAvailable : true));

    res.status(200).json(
      new ApiResponse(200, 'Available rooms fetched successfully', {
        items,
        nights,
        total: items.length,
      })
    );
  })
);

// GET /api/v1/rooms/:roomId — Single room details
router.get(
  '/:roomId',
  asyncHandler(async (req, res) => {
    const { roomId } = req.params;
    const query = mongoose.isValidObjectId(roomId)
      ? { _id: roomId, isActive: true }
      : { roomNumber: String(roomId).toUpperCase(), isActive: true };

    const room = await Room.findOne(query);
    if (!room) {
      throw new ApiError(404, 'Room not found');
    }

    res.status(200).json(
      new ApiResponse(200, 'Room details fetched successfully', {
        room: formatPublicRoom(room, room.status === 'AVAILABLE'),
      })
    );
  })
);

module.exports = router;
