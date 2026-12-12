const ApiError = require('../../utils/ApiError');
const { ACTIVE_BOOKING_STATUSES } = require('../../utils/constants');
const {
  normalizeToUTCMidnight,
  calculateNights,
  generateBookingReference,
} = require('../../utils/validators');
const { runInTransaction } = require('../../utils/transaction');
const Hotel = require('../hotels/hotel.model');
const Room = require('../rooms/room.model');
const Booking = require('./booking.model');

const PENDING_HOLD_MINUTES = 15;
const TAX_RATE = 0.12;

const ALLOWED_BOOKING_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED', 'EXPIRED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED'],
  CHECKED_IN: ['CHECKED_OUT'],
  CHECKED_OUT: [],
  CANCELLED: [],
  EXPIRED: [],
};

const roundCurrency = (amount) => Math.round(amount * 100) / 100;

const parseAndValidateDates = (checkInInput, checkOutInput) => {
  const checkInDate = normalizeToUTCMidnight(checkInInput);
  const checkOutDate = normalizeToUTCMidnight(checkOutInput);

  if (!checkInDate || !checkOutDate) {
    throw new ApiError(400, 'Invalid check-in or check-out date');
  }

  const todayUTC = normalizeToUTCMidnight(new Date());
  if (checkInDate < todayUTC) {
    throw new ApiError(400, 'Check-in date cannot be in the past');
  }

  if (checkOutDate <= checkInDate) {
    throw new ApiError(400, 'Check-out date must be after check-in date');
  }

  const nights = calculateNights(checkInDate, checkOutDate);
  if (nights < 1) {
    throw new ApiError(400, 'Stay must be at least 1 night');
  }

  return { checkInDate, checkOutDate, nights };
};

const buildOverlapFilter = ({ roomId, checkInDate, checkOutDate, now = new Date() }) => ({
  roomId,
  status: { $in: ACTIVE_BOOKING_STATUSES },
  checkInDate: { $lt: checkOutDate },
  checkOutDate: { $gt: checkInDate },
  $or: [
    { status: { $nin: ['PENDING', 'pending'] } },
    { expiresAt: { $gt: now } },
  ],
});

const calculatePricing = (pricePerNight, nights) => {
  const subtotal = roundCurrency(pricePerNight * nights);
  const taxAmount = roundCurrency(subtotal * TAX_RATE);
  const totalAmount = roundCurrency(subtotal + taxAmount);
  return { subtotal, taxAmount, totalAmount };
};

const formatBooking = (booking, { includeAuditLogs = false } = {}) => ({
  id: booking._id.toString(),
  bookingReference: booking.bookingReference,
  userId: booking.userId.toString(),
  hotelId: booking.hotelId.toString(),
  roomId: booking.roomId.toString(),
  checkInDate: booking.checkInDate,
  checkOutDate: booking.checkOutDate,
  nights: booking.nights,
  guestsCount: booking.guestsCount,
  pricePerNightSnapshot: booking.pricePerNightSnapshot,
  taxAmount: booking.taxAmount,
  totalAmount: booking.totalAmount,
  currency: booking.currency,
  status: booking.status,
  guestDetails: booking.guestDetails || null,
  specialRequests: booking.specialRequests || null,
  expiresAt: booking.expiresAt || null,
  expiredAt: booking.expiredAt || null,
  cancelledAt: booking.cancelledAt || null,
  cancellationReason: booking.cancellationReason || null,
  ...(includeAuditLogs ? { auditLogs: booking.auditLogs || [] } : {}),
  createdAt: booking.createdAt,
  updatedAt: booking.updatedAt,
});

const syncExpiredIfNeeded = async (booking, session = null) => {
  const now = new Date();
  if (
    (booking.status === 'PENDING' || booking.status === 'pending') &&
    booking.expiresAt &&
    booking.expiresAt <= now
  ) {
    booking.status = 'EXPIRED';
    booking.expiredAt = now;
    await booking.save(session ? { session } : undefined);
    return true;
  }
  return false;
};

const checkAvailability = async ({ hotelId, roomId, checkInDate, checkOutDate }) => {
  const dates = parseAndValidateDates(checkInDate, checkOutDate);

  const roomQuery = { _id: roomId, isActive: true };
  if (hotelId) roomQuery.hotelId = hotelId;

  const room = await Room.findOne(roomQuery);
  if (!room) {
    throw new ApiError(404, 'Room not found or inactive');
  }

  const hotel = await Hotel.findOne({
    _id: room.hotelId,
    isActive: true,
    approvalStatus: 'APPROVED',
  });
  if (!hotel) {
    throw new ApiError(404, 'Hotel is unavailable for reservations');
  }

  const conflict = await Booking.findOne(
    buildOverlapFilter({
      roomId: room._id,
      checkInDate: dates.checkInDate,
      checkOutDate: dates.checkOutDate,
    })
  ).select('_id');

  const pricing = calculatePricing(room.pricePerNight, dates.nights);

  return {
    available: !conflict,
    hotelId: hotel._id.toString(),
    roomId: room._id.toString(),
    checkInDate: dates.checkInDate,
    checkOutDate: dates.checkOutDate,
    nights: dates.nights,
    pricePerNight: room.pricePerNight,
    currency: room.currency,
    ...pricing,
  };
};

const createBooking = async (actor, payload, idempotencyKeyInput) => {
  const idempotencyKey = (idempotencyKeyInput || payload.idempotencyKey || '').trim() || undefined;
  const dates = parseAndValidateDates(payload.checkInDate, payload.checkOutDate);
  const guestsCount = Number(payload.guestsCount);

  if (idempotencyKey) {
    const existing = await Booking.findOne({ userId: actor.id, idempotencyKey });
    if (existing) {
      return { booking: formatBooking(existing), replayed: true };
    }
  }

  try {
    const created = await runInTransaction(async (session) => {
      if (idempotencyKey) {
        const existingInTx = await Booking.findOne({
          userId: actor.id,
          idempotencyKey,
        }).session(session);
        if (existingInTx) {
          return { doc: existingInTx, replayed: true };
        }
      }

      // Acquire document-level write lock on Room to serialize concurrent reservations
      const room = await Room.findOneAndUpdate(
        { _id: payload.roomId, hotelId: payload.hotelId, isActive: true },
        { $inc: { bookingLockVersion: 1 } },
        { session, returnDocument: 'after' }
      );

      if (!room) {
        throw new ApiError(404, 'Room not found or inactive for this hotel');
      }

      const hotel = await Hotel.findOne({
        _id: payload.hotelId,
        isActive: true,
        approvalStatus: 'APPROVED',
      }).session(session);

      if (!hotel) {
        throw new ApiError(404, 'Hotel is not available for reservations');
      }

      if (guestsCount > room.maxOccupancy) {
        throw new ApiError(
          400,
          `Guest count (${guestsCount}) exceeds room maximum occupancy (${room.maxOccupancy})`
        );
      }

      const now = new Date();
      const conflict = await Booking.findOne(
        buildOverlapFilter({
          roomId: room._id,
          checkInDate: dates.checkInDate,
          checkOutDate: dates.checkOutDate,
          now,
        })
      )
        .select('_id')
        .session(session);

      if (conflict) {
        throw new ApiError(409, 'Room is unavailable for the selected dates');
      }

      const pricing = calculatePricing(room.pricePerNight, dates.nights);
      const expiresAt = new Date(now.getTime() + PENDING_HOLD_MINUTES * 60 * 1000);

      const guestDetails = {
        fullName: payload.guestDetails?.fullName || actor.fullName,
        email: payload.guestDetails?.email || actor.email,
        ...(payload.guestDetails?.phone ? { phone: payload.guestDetails.phone } : {}),
      };

      const [bookingDoc] = await Booking.create(
        [
          {
            bookingReference: generateBookingReference(now),
            ...(idempotencyKey ? { idempotencyKey } : {}),
            userId: actor.id,
            hotelId: hotel._id,
            roomId: room._id,
            checkInDate: dates.checkInDate,
            checkOutDate: dates.checkOutDate,
            nights: dates.nights,
            guestsCount,
            pricePerNightSnapshot: room.pricePerNight,
            taxAmount: pricing.taxAmount,
            totalAmount: pricing.totalAmount,
            currency: room.currency,
            status: 'PENDING',
            guestDetails,
            specialRequests: payload.specialRequests,
            expiresAt,
          },
        ],
        { session }
      );

      return { doc: bookingDoc, replayed: false };
    });

    return {
      booking: formatBooking(created.doc),
      replayed: created.replayed,
    };
  } catch (err) {
    if (
      err.code === 11000 &&
      idempotencyKey &&
      err.keyPattern &&
      err.keyPattern.idempotencyKey
    ) {
      const existing = await Booking.findOne({ userId: actor.id, idempotencyKey });
      if (existing) {
        return { booking: formatBooking(existing), replayed: true };
      }
    }
    throw err;
  }
};

const assertBookingAccess = async (booking, actor) => {
  if (actor.role === 'ADMIN') return;
  if (booking.userId.toString() === actor.id) return;

  if (actor.role === 'HOTEL_OWNER') {
    const hotel = await Hotel.findById(booking.hotelId).select('ownerId');
    if (hotel?.ownerId && hotel.ownerId.toString() === actor.id) {
      return;
    }
  }

  throw new ApiError(403, 'You are not authorized to access this booking');
};

const getBookingById = async (bookingId, actor) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }
  await assertBookingAccess(booking, actor);
  await syncExpiredIfNeeded(booking);
  return formatBooking(booking, { includeAuditLogs: actor.role === 'ADMIN' });
};

const getBookingByReference = async (reference, actor) => {
  const booking = await Booking.findOne({
    bookingReference: String(reference).trim().toUpperCase(),
  });
  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }
  await assertBookingAccess(booking, actor);
  await syncExpiredIfNeeded(booking);
  return formatBooking(booking, { includeAuditLogs: actor.role === 'ADMIN' });
};

const getBookingStatus = async (bookingId, actor) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }
  await assertBookingAccess(booking, actor);
  await syncExpiredIfNeeded(booking);
  return {
    id: booking._id.toString(),
    bookingReference: booking.bookingReference,
    status: booking.status,
    expiresAt: booking.expiresAt || null,
    expiredAt: booking.expiredAt || null,
    cancelledAt: booking.cancelledAt || null,
    cancellationReason: booking.cancellationReason || null,
  };
};

const listUserBookings = async (userId, queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 10, 1), 50);
  const skip = (page - 1) * limit;

  const filter = { userId };
  if (queryParams.status) {
    filter.status = queryParams.status;
  }

  const [items, total] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Booking.countDocuments(filter),
  ]);

  return {
    items: items.map((b) => formatBooking(b)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const listHotelBookings = async (hotelId, actor, queryParams) => {
  const hotel = await Hotel.findById(hotelId).select('ownerId');
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }
  if (actor.role !== 'ADMIN' && (!hotel.ownerId || hotel.ownerId.toString() !== actor.id)) {
    throw new ApiError(403, 'You are not authorized to view bookings for this hotel');
  }

  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 10, 1), 50);
  const skip = (page - 1) * limit;

  const filter = { hotelId };
  if (queryParams.status) filter.status = queryParams.status;

  const [items, total] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Booking.countDocuments(filter),
  ]);

  return {
    items: items.map((b) => formatBooking(b)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const listAdminBookings = async (queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const filter = {};
  if (queryParams.status) filter.status = queryParams.status;
  if (queryParams.hotelId) filter.hotelId = queryParams.hotelId;

  const [items, total] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Booking.countDocuments(filter),
  ]);

  return {
    items: items.map((b) => formatBooking(b, { includeAuditLogs: true })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const confirmBooking = async (bookingId, actor) => {
  return runInTransaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) {
      throw new ApiError(404, 'Booking not found');
    }

    if (actor.role !== 'ADMIN' && booking.userId.toString() !== actor.id) {
      throw new ApiError(403, 'You are not authorized to confirm this booking');
    }

    if (await syncExpiredIfNeeded(booking, session)) {
      throw new ApiError(409, 'Booking payment hold has expired and cannot be confirmed');
    }

    if (booking.status !== 'PENDING' && booking.status !== 'pending') {
      throw new ApiError(409, `Cannot confirm booking with status '${booking.status}'`);
    }

    booking.status = 'CONFIRMED';
    booking.expiresAt = undefined;
    await booking.save({ session });

    return formatBooking(booking);
  });
};

const cancelBooking = async (bookingId, actor, reason) => {
  return runInTransaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) {
      throw new ApiError(404, 'Booking not found');
    }

    if (actor.role !== 'ADMIN' && booking.userId.toString() !== actor.id) {
      throw new ApiError(403, 'You are not authorized to cancel this booking');
    }

    if (await syncExpiredIfNeeded(booking, session)) {
      throw new ApiError(409, 'Expired bookings cannot be cancelled');
    }

    if (booking.status === 'EXPIRED') {
      throw new ApiError(409, 'Expired bookings cannot be cancelled');
    }

    if (booking.status === 'CANCELLED' || booking.status === 'cancelled') {
      throw new ApiError(409, 'Booking is already cancelled');
    }

    const upperStatus = booking.status.toUpperCase();
    if (!ALLOWED_BOOKING_TRANSITIONS[upperStatus]?.includes('CANCELLED')) {
      throw new ApiError(409, `Cannot cancel booking with status '${booking.status}'`);
    }

    const now = new Date();
    booking.status = 'CANCELLED';
    booking.cancelledAt = now;
    booking.cancellationReason = reason || 'Cancelled by user';
    await booking.save({ session });

    return formatBooking(booking);
  });
};

const adminOverrideBooking = async (bookingId, adminActor, { status, reason }) => {
  return runInTransaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) {
      throw new ApiError(404, 'Booking not found');
    }

    const previousStatus = booking.status;
    if (previousStatus === status) {
      throw new ApiError(400, `Booking is already in '${status}' status`);
    }

    const now = new Date();
    booking.status = status;
    if (status === 'CONFIRMED') booking.expiresAt = undefined;
    if (status === 'EXPIRED') booking.expiredAt = now;
    if (status === 'CANCELLED') {
      booking.cancelledAt = now;
      booking.cancellationReason = reason;
    }

    booking.auditLogs = [
      ...(booking.auditLogs || []),
      {
        action: 'ADMIN_STATUS_OVERRIDE',
        actorId: adminActor.id,
        actorRole: adminActor.role,
        previousStatus,
        newStatus: status,
        reason,
        timestamp: now,
      },
    ];

    await booking.save({ session });
    return formatBooking(booking, { includeAuditLogs: true });
  });
};

const expireStalePendingBookings = async () => {
  const now = new Date();
  const result = await Booking.updateMany(
    {
      status: { $in: ['PENDING', 'pending'] },
      expiresAt: { $lte: now },
    },
    {
      $set: {
        status: 'EXPIRED',
        expiredAt: now,
      },
    }
  );

  return result.modifiedCount || 0;
};

module.exports = {
  checkAvailability,
  createBooking,
  getBookingById,
  getBookingByReference,
  getBookingStatus,
  listUserBookings,
  listHotelBookings,
  listAdminBookings,
  confirmBooking,
  cancelBooking,
  adminOverrideBooking,
  expireStalePendingBookings,
  ALLOWED_BOOKING_TRANSITIONS,
  PENDING_HOLD_MINUTES,
};
