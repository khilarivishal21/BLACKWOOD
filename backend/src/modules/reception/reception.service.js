const crypto = require('crypto');
const ApiError = require('../../utils/ApiError');
const { ACTIVE_BOOKING_STATUSES } = require('../../utils/constants');
const { normalizeToUTCMidnight } = require('../../utils/validators');
const { runInTransaction } = require('../../utils/transaction');
const User = require('../users/user.model');
const Hotel = require('../hotels/hotel.model');
const Room = require('../rooms/room.model');
const Booking = require('../bookings/booking.model');
const Payment = require('../payments/payment.model');
const bookingService = require('../bookings/booking.service');
const invoiceService = require('../invoices/invoice.service');

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getUtcDayBounds = (date = new Date()) => {
  const start = normalizeToUTCMidnight(date);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
};

const getOverview = async () => {
  const { start, end } = getUtcDayBounds();
  const activeHotel = await Hotel.findOne({ isActive: true, approvalStatus: 'APPROVED' })
    .sort({ createdAt: 1 })
    .select('_id');
  const roomFilter = { isActive: true, ...(activeHotel ? { hotelId: activeHotel._id } : {}) };

  const [
    todaysArrivals,
    todaysDepartures,
    availableRooms,
    occupiedRooms,
    upcomingReservations,
  ] = await Promise.all([
    Booking.countDocuments({
      checkInDate: { $gte: start, $lt: end },
      status: { $in: ['CONFIRMED', 'PENDING', 'CHECKED_IN'] },
    }),
    Booking.countDocuments({
      checkOutDate: { $gte: start, $lt: end },
      status: { $in: ['CHECKED_IN', 'CONFIRMED'] },
    }),
    Room.countDocuments({ ...roomFilter, status: 'AVAILABLE' }),
    Room.countDocuments({ ...roomFilter, status: 'OCCUPIED' }),
    Booking.countDocuments({
      checkInDate: { $gte: end },
      status: { $in: ['CONFIRMED', 'PENDING'] },
    }),
  ]);

  return {
    todaysArrivals,
    todaysDepartures,
    availableRooms,
    occupiedRooms,
    upcomingReservations,
  };
};

const listReservations = async (query = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 50);
  const { start, end } = getUtcDayBounds();

  const filter = {};
  if (query.status) {
    filter.status = query.status;
  }

  if (query.scope === 'arrivals') {
    filter.checkInDate = { $gte: start, $lt: end };
    filter.status = { $in: ['CONFIRMED', 'PENDING', 'CHECKED_IN'] };
  } else if (query.scope === 'departures') {
    filter.checkOutDate = { $gte: start, $lt: end };
    filter.status = { $in: ['CHECKED_IN', 'CONFIRMED', 'CHECKED_OUT', 'COMPLETED'] };
  } else if (query.scope === 'upcoming') {
    filter.checkInDate = { $gte: end };
    filter.status = { $in: ['CONFIRMED', 'PENDING'] };
  }

  if (query.search) {
    const safe = new RegExp(escapeRegex(query.search.trim()), 'i');
    const matchingUsers = await User.find({
      $or: [{ fullName: safe }, { email: safe }],
    }).select('_id');
    const userIds = matchingUsers.map((u) => u._id);

    filter.$or = [
      { bookingReference: safe },
      { 'guestDetails.fullName': safe },
      { 'guestDetails.email': safe },
      ...(userIds.length > 0 ? [{ userId: { $in: userIds } }] : []),
    ];
  }

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate('userId', 'fullName email phone')
      .populate('roomId', 'roomNumber title type pricePerNight status')
      .sort({ checkInDate: 1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Booking.countDocuments(filter),
  ]);

  return {
    items: items.map((b) => ({
      id: b._id.toString(),
      bookingId: b.bookingReference,
      bookingReference: b.bookingReference,
      customer: b.userId
        ? {
            id: b.userId._id.toString(),
            name: b.userId.fullName,
            email: b.userId.email,
            phone: b.userId.phone || null,
          }
        : null,
      room: b.roomId
        ? {
            id: b.roomId._id.toString(),
            roomNumber: b.roomId.roomNumber,
            title: b.roomId.title,
            category: b.roomId.type,
            status: b.roomId.status,
          }
        : null,
      guestDetails: b.guestDetails || null,
      checkInDate: b.checkInDate,
      checkOutDate: b.checkOutDate,
      nights: b.nights,
      guestsCount: b.guestsCount,
      totalAmount: b.totalAmount,
      currency: b.currency,
      bookingStatus: b.status,
      status: b.status,
      paymentStatus: b.paymentStatus || 'PENDING',
      createdAt: b.createdAt,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const listCustomers = async (query = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 50);
  const filter = { role: 'CUSTOMER' };

  if (query.search) {
    const safe = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ fullName: safe }, { email: safe }, { phone: safe }];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .select('fullName email phone isActive createdAt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    items: items.map((u) => ({
      id: u._id.toString(),
      name: u.fullName,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone || null,
      isActive: u.isActive,
      createdAt: u.createdAt,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const registerCustomer = async ({ fullName, name, email, phone, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'Email is already registered');
  }

  const customer = await User.create({
    fullName: fullName || name,
    email: normalizedEmail,
    phone,
    password,
    role: 'CUSTOMER',
    isActive: true,
  });

  return {
    id: customer._id.toString(),
    name: customer.fullName,
    fullName: customer.fullName,
    email: customer.email,
    phone: customer.phone || null,
    role: customer.role,
    isActive: customer.isActive,
    createdAt: customer.createdAt,
  };
};

const createWalkInBooking = async (actor, payload) => {
  const customer = await User.findOne({ _id: payload.customerId, role: 'CUSTOMER' });
  if (!customer) {
    throw new ApiError(404, 'Customer account not found');
  }

  const result = await bookingService.createBooking(
    {
      id: customer._id.toString(),
      fullName: customer.fullName,
      email: customer.email,
      role: 'CUSTOMER',
    },
    {
      roomId: payload.roomId,
      checkInDate: payload.checkInDate,
      checkOutDate: payload.checkOutDate,
      guestsCount: payload.guestsCount,
      specialRequests: payload.specialRequests,
      guestDetails: {
        fullName: customer.fullName,
        email: customer.email,
        ...(customer.phone ? { phone: customer.phone } : {}),
      },
    }
  );

  let booking = result.booking;
  if (payload.recordOfflinePayment) {
    const paid = await recordOfflinePayment(actor, {
      bookingId: booking.id,
      paymentMethod: payload.paymentMethod || 'pay_at_hotel',
    });
    booking = paid.booking;
  }

  return booking;
};

const assignRoom = async (actor, bookingId, newRoomId) => {
  return runInTransaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) {
      throw new ApiError(404, 'Reservation not found');
    }

    if (['CANCELLED', 'EXPIRED', 'COMPLETED', 'CHECKED_OUT'].includes(booking.status)) {
      throw new ApiError(409, `Cannot assign room for ${booking.status} reservation`);
    }

    const room = await Room.findOneAndUpdate(
      { _id: newRoomId, isActive: true },
      { $inc: { bookingLockVersion: 1 } },
      { session, returnDocument: 'after' }
    );
    if (!room) {
      throw new ApiError(404, 'Target room not found or inactive');
    }
    if (room.status !== 'AVAILABLE') {
      throw new ApiError(409, `Room ${room.roomNumber} is currently ${room.status}`);
    }
    if (booking.guestsCount > room.maxOccupancy) {
      throw new ApiError(
        400,
        `Reservation has ${booking.guestsCount} guests, exceeding room capacity (${room.maxOccupancy})`
      );
    }

    const now = new Date();
    const conflict = await Booking.findOne({
      _id: { $ne: booking._id },
      roomId: room._id,
      status: { $in: ACTIVE_BOOKING_STATUSES },
      checkInDate: { $lt: booking.checkOutDate },
      checkOutDate: { $gt: booking.checkInDate },
      $or: [{ status: { $nin: ['PENDING', 'pending'] } }, { expiresAt: { $gt: now } }],
    })
      .select('_id')
      .session(session);

    if (conflict) {
      throw new ApiError(409, `Room ${room.roomNumber} has an overlapping reservation`);
    }

    booking.roomId = room._id;
    booking.auditLogs.push({
      action: 'ASSIGN_ROOM',
      actorId: actor.id,
      actorRole: actor.role,
      previousStatus: booking.status,
      newStatus: booking.status,
      reason: `Assigned to room ${room.roomNumber}`,
    });
    await booking.save({ session });

    return bookingService.formatBooking(booking);
  });
};

const checkInGuest = async (actor, bookingId) => {
  return runInTransaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) {
      throw new ApiError(404, 'Reservation not found');
    }
    if (!['CONFIRMED', 'PENDING'].includes(booking.status)) {
      throw new ApiError(409, `Cannot check in a ${booking.status} reservation`);
    }

    const prevStatus = booking.status;
    booking.status = 'CHECKED_IN';
    booking.auditLogs.push({
      action: 'CHECK_IN',
      actorId: actor.id,
      actorRole: actor.role,
      previousStatus: prevStatus,
      newStatus: 'CHECKED_IN',
      reason: 'Guest checked in at reception desk',
    });
    await booking.save({ session });

    await Room.findByIdAndUpdate(
      booking.roomId,
      { $set: { status: 'OCCUPIED' } },
      { session }
    );

    return bookingService.formatBooking(booking);
  });
};

const checkOutGuest = async (actor, bookingId) => {
  return runInTransaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) {
      throw new ApiError(404, 'Reservation not found');
    }
    if (!['CHECKED_IN', 'CONFIRMED'].includes(booking.status)) {
      throw new ApiError(409, `Cannot check out a ${booking.status} reservation`);
    }

    const prevStatus = booking.status;
    booking.status = 'COMPLETED';
    booking.auditLogs.push({
      action: 'CHECK_OUT',
      actorId: actor.id,
      actorRole: actor.role,
      previousStatus: prevStatus,
      newStatus: 'COMPLETED',
      reason: 'Guest checked out at reception desk',
    });
    await booking.save({ session });

    await Room.findByIdAndUpdate(
      booking.roomId,
      { $set: { status: 'CLEANING' } },
      { session }
    );

    return bookingService.formatBooking(booking);
  });
};

const listOperationalRooms = async () => {
  const activeHotel = await Hotel.findOne({ isActive: true, approvalStatus: 'APPROVED' })
    .sort({ createdAt: 1 })
    .select('_id');
  const filter = { isActive: true, ...(activeHotel ? { hotelId: activeHotel._id } : {}) };

  const rooms = await Room.find(filter).sort({ roomNumber: 1 });
  return rooms.map((r) => ({
    id: r._id.toString(),
    roomNumber: r.roomNumber,
    title: r.title,
    category: r.type,
    capacity: r.maxOccupancy,
    pricePerNight: r.pricePerNight,
    currency: r.currency,
    status: r.status,
  }));
};

const updateOperationalRoomStatus = async (roomId, status) => {
  const room = await Room.findOneAndUpdate(
    { _id: roomId, isActive: true },
    { $set: { status } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!room) {
    throw new ApiError(404, 'Room not found');
  }

  return {
    id: room._id.toString(),
    roomNumber: room.roomNumber,
    title: room.title,
    category: room.type,
    status: room.status,
  };
};

const listDeskPayments = async (query = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 50);

  const [items, total] = await Promise.all([
    Payment.find({})
      .populate('bookingId', 'bookingReference checkInDate checkOutDate status totalAmount')
      .populate('userId', 'fullName email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Payment.countDocuments({}),
  ]);

  return {
    items: items.map((p) => ({
      id: p._id.toString(),
      bookingId: p.bookingId?._id?.toString() || null,
      bookingReference: p.bookingId?.bookingReference || null,
      customerName: p.userId?.fullName || null,
      amount: p.amount,
      currency: p.currency,
      paymentMethod: p.method,
      paymentStatus: p.status,
      transactionId: p.transactionId || p.gatewayPaymentId || null,
      paymentDate: p.paidAt || p.createdAt,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const recordOfflinePayment = async (actor, { bookingId, paymentMethod, transactionId }) => {
  return runInTransaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) {
      throw new ApiError(404, 'Booking not found');
    }
    if (['CANCELLED', 'EXPIRED'].includes(booking.status)) {
      throw new ApiError(409, `Cannot record payment for ${booking.status} booking`);
    }

    const existingPaid = await Payment.findOne({
      bookingId: booking._id,
      status: { $in: ['PAID', 'paid'] },
    }).session(session);
    if (existingPaid) {
      throw new ApiError(409, 'Booking is already paid');
    }

    const txRef = transactionId || `DESK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const now = new Date();

    const [paymentDoc] = await Payment.create(
      [
        {
          bookingId: booking._id,
          userId: booking.userId,
          amount: booking.totalAmount,
          currency: booking.currency,
          method: paymentMethod || 'pay_at_hotel',
          status: 'PAID',
          provider: 'desk_offline',
          transactionId: txRef,
          paidAt: now,
        },
      ],
      { session }
    );

    booking.paymentStatus = 'PAID';
    if (booking.status === 'PENDING') {
      booking.status = 'CONFIRMED';
    }
    booking.auditLogs.push({
      action: 'OFFLINE_PAYMENT',
      actorId: actor.id,
      actorRole: actor.role,
      previousStatus: booking.status,
      newStatus: booking.status,
      reason: `Offline payment recorded (${paymentMethod || 'pay_at_hotel'} · ${txRef})`,
    });
    await booking.save({ session });

    return {
      booking: bookingService.formatBooking(booking),
      payment: {
        id: paymentDoc._id.toString(),
        amount: paymentDoc.amount,
        currency: paymentDoc.currency,
        paymentMethod: paymentDoc.method,
        paymentStatus: paymentDoc.status,
        transactionId: paymentDoc.transactionId,
        paymentDate: paymentDoc.paidAt,
      },
    };
  });
};

const getReceipt = async (bookingId) => {
  return invoiceService.generateOrGetInvoice(bookingId, { role: 'RECEPTIONIST' });
};

module.exports = {
  getOverview,
  listReservations,
  listCustomers,
  registerCustomer,
  createWalkInBooking,
  assignRoom,
  checkInGuest,
  checkOutGuest,
  listOperationalRooms,
  updateOperationalRoomStatus,
  listDeskPayments,
  recordOfflinePayment,
  getReceipt,
};
