const ApiError = require('../../utils/ApiError');
const { ACTIVE_BOOKING_STATUSES } = require('../../utils/constants');
const User = require('../users/user.model');
const Hotel = require('../hotels/hotel.model');
const Room = require('../rooms/room.model');
const Booking = require('../bookings/booking.model');
const Payment = require('../payments/payment.model');
const Review = require('../reviews/review.model');
const PlatformSetting = require('./settings.model');

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getOverviewAndAnalytics = async () => {
  const [
    totalUsers,
    totalHotels,
    totalRooms,
    totalBookings,
    pendingHotels,
    activeBookings,
    cancelledBookings,
    revenueAgg,
    monthlyRevenueAgg,
    bookingStatusAgg,
    userGrowthAgg,
    hotelPerformanceAgg,
    paymentStatsAgg,
  ] = await Promise.all([
    User.countDocuments(),
    Hotel.countDocuments(),
    Room.countDocuments(),
    Booking.countDocuments(),
    Hotel.countDocuments({ approvalStatus: 'PENDING' }),
    Booking.countDocuments({ status: { $in: ACTIVE_BOOKING_STATUSES } }),
    Booking.countDocuments({ status: { $in: ['CANCELLED', 'cancelled'] } }),
    Payment.aggregate([
      {
        $match: {
          status: { $in: ['PAID', 'paid', 'PARTIALLY_REFUNDED', 'partially_refunded'] },
        },
      },
      {
        $group: {
          _id: null,
          gross: { $sum: '$amount' },
          refunded: { $sum: { $ifNull: ['$refundedAmount', 0] } },
        },
      },
    ]),
    Payment.aggregate([
      {
        $match: {
          status: {
            $in: ['PAID', 'paid', 'PARTIALLY_REFUNDED', 'partially_refunded'],
          },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m', date: { $ifNull: ['$paidAt', '$createdAt'] } },
          },
          revenue: {
            $sum: { $subtract: ['$amount', { $ifNull: ['$refundedAmount', 0] }] },
          },
          transactions: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 12 },
      { $project: { _id: 0, month: '$_id', revenue: { $round: ['$revenue', 2] }, transactions: 1 } },
    ]),
    Booking.aggregate([
      { $group: { _id: { $toUpper: '$status' }, count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } },
    ]),
    User.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          users: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 12 },
      { $project: { _id: 0, month: '$_id', users: 1 } },
    ]),
    Hotel.find({ approvalStatus: 'APPROVED', isActive: true })
      .sort({ averageRating: -1, totalReviews: -1 })
      .limit(6)
      .select('name averageRating totalReviews starRating'),
    Payment.aggregate([
      { $group: { _id: { $toUpper: '$status' }, count: { $sum: 1 }, amount: { $sum: '$amount' } } },
      { $project: { _id: 0, status: '$_id', count: 1, amount: { $round: ['$amount', 2] } } },
    ]),
  ]);

  const grossRevenue = revenueAgg[0]?.gross || 0;
  const refundedRevenue = revenueAgg[0]?.refunded || 0;
  const totalRevenue = Math.round((grossRevenue - refundedRevenue) * 100) / 100;

  return {
    kpis: {
      totalUsers,
      totalHotels,
      totalRooms,
      totalBookings,
      totalRevenue,
      pendingHotelApprovals: pendingHotels,
      activeBookings,
      cancelledBookings,
    },
    charts: {
      monthlyRevenue: monthlyRevenueAgg,
      bookingStatusDistribution: bookingStatusAgg,
      userRegistrationGrowth: userGrowthAgg,
      hotelPerformance: hotelPerformanceAgg.map((h) => ({
        name: h.name.length > 20 ? `${h.name.slice(0, 18)}…` : h.name,
        averageRating: h.averageRating || 0,
        totalReviews: h.totalReviews || 0,
      })),
      paymentStatistics: paymentStatsAgg,
    },
  };
};

const listUsers = async (queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 15, 1), 50);
  const skip = (page - 1) * limit;

  const filter = {};
  if (queryParams.role) filter.role = queryParams.role;
  if (queryParams.isActive !== undefined) filter.isActive = queryParams.isActive === 'true';
  if (queryParams.search) {
    const regex = new RegExp(escapeRegex(queryParams.search.trim()), 'i');
    filter.$or = [{ fullName: regex }, { email: regex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('fullName email phone role isActive lastLoginAt createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    items: users.map((u) => ({
      id: u._id.toString(),
      fullName: u.fullName,
      email: u.email,
      phone: u.phone || null,
      role: u.role,
      isActive: u.isActive,
      lastLoginAt: u.lastLoginAt || null,
      createdAt: u.createdAt,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const updateUserStatus = async (targetUserId, adminId, isActive) => {
  if (targetUserId === adminId && !isActive) {
    throw new ApiError(400, 'Administrators cannot deactivate their own account');
  }

  const user = await User.findByIdAndUpdate(
    targetUserId,
    { $set: { isActive: Boolean(isActive) } },
    { returnDocument: 'after' }
  ).select('fullName email phone role isActive createdAt');

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return {
    id: user._id.toString(),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || null,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
};

const updateHotelStatus = async (hotelId, isActive) => {
  const hotel = await Hotel.findByIdAndUpdate(
    hotelId,
    { $set: { isActive: Boolean(isActive) } },
    { returnDocument: 'after' }
  );

  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  return {
    id: hotel._id.toString(),
    name: hotel.name,
    isActive: hotel.isActive,
    approvalStatus: hotel.approvalStatus,
  };
};

const listPayments = async (queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 15, 1), 50);
  const skip = (page - 1) * limit;

  const filter = {};
  if (queryParams.status) filter.status = queryParams.status;

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .populate('userId', 'fullName email')
      .populate('bookingId', 'bookingReference status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Payment.countDocuments(filter),
  ]);

  return {
    items: items.map((p) => ({
      id: p._id.toString(),
      bookingId: p.bookingId?._id ? p.bookingId._id.toString() : p.bookingId?.toString(),
      bookingReference: p.bookingId?.bookingReference || null,
      bookingStatus: p.bookingId?.status || null,
      userName: p.userId?.fullName || null,
      userEmail: p.userId?.email || null,
      amount: p.amount,
      currency: p.currency,
      method: p.method,
      status: p.status,
      refundedAmount: p.refundedAmount || 0,
      gatewayOrderId: p.gatewayOrderId || null,
      gatewayPaymentId: p.gatewayPaymentId || null,
      latePaymentFlag: Boolean(p.latePaymentFlag),
      createdAt: p.createdAt,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const listReviews = async (queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 15, 1), 50);
  const skip = (page - 1) * limit;

  const filter = {};
  if (queryParams.status) filter.status = queryParams.status;

  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate('userId', 'fullName email')
      .populate('hotelId', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Review.countDocuments(filter),
  ]);

  return {
    items: items.map((r) => ({
      id: r._id.toString(),
      hotelId: r.hotelId?._id ? r.hotelId._id.toString() : r.hotelId?.toString(),
      hotelName: r.hotelId?.name || null,
      authorName: r.userId?.fullName || null,
      rating: r.rating,
      title: r.title || null,
      comment: r.comment,
      status: r.status,
      moderationReason: r.moderationReason || null,
      reportCount: r.reportCount || 0,
      createdAt: r.createdAt,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

const getPlatformSettings = async () => {
  const doc = await PlatformSetting.findOneAndUpdate(
    { key: 'global' },
    { $setOnInsert: { key: 'global', taxRate: 0.12, pendingHoldMinutes: 15, maintenanceMode: false } },
    { upsert: true, returnDocument: 'after' }
  );

  return {
    taxRate: doc.taxRate,
    pendingHoldMinutes: doc.pendingHoldMinutes,
    maintenanceMode: doc.maintenanceMode,
    updatedAt: doc.updatedAt,
  };
};

const updatePlatformSettings = async (adminId, payload) => {
  const updates = { updatedBy: adminId };
  if (payload.taxRate !== undefined) updates.taxRate = Number(payload.taxRate);
  if (payload.pendingHoldMinutes !== undefined) {
    updates.pendingHoldMinutes = Number(payload.pendingHoldMinutes);
  }
  if (payload.maintenanceMode !== undefined) {
    updates.maintenanceMode = Boolean(payload.maintenanceMode);
  }

  const doc = await PlatformSetting.findOneAndUpdate(
    { key: 'global' },
    { $set: updates, $setOnInsert: { key: 'global' } },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );

  return {
    taxRate: doc.taxRate,
    pendingHoldMinutes: doc.pendingHoldMinutes,
    maintenanceMode: doc.maintenanceMode,
    updatedAt: doc.updatedAt,
  };
};

const createReceptionist = async ({ fullName, name, email, phone, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'Email is already registered');
  }

  const receptionist = await User.create({
    fullName: fullName || name,
    email: normalizedEmail,
    phone,
    password,
    role: 'RECEPTIONIST',
    isActive: true,
  });

  return {
    id: receptionist._id.toString(),
    name: receptionist.fullName,
    fullName: receptionist.fullName,
    email: receptionist.email,
    phone: receptionist.phone || null,
    role: receptionist.role,
    isActive: receptionist.isActive,
    createdAt: receptionist.createdAt,
  };
};

const updateReceptionist = async (id, payload) => {
  const user = await User.findOne({ _id: id, role: 'RECEPTIONIST' });
  if (!user) {
    throw new ApiError(404, 'Receptionist account not found');
  }

  if (payload.fullName || payload.name) {
    user.fullName = payload.fullName || payload.name;
  }
  if (payload.phone !== undefined) {
    user.phone = payload.phone;
  }
  if (payload.isActive !== undefined) {
    user.isActive = Boolean(payload.isActive);
  }
  await user.save();

  return {
    id: user._id.toString(),
    name: user.fullName,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || null,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
};

const getFlagshipHotelId = async () => {
  let hotel = await Hotel.findOne({ isActive: true, approvalStatus: 'APPROVED' })
    .sort({ createdAt: 1 })
    .select('_id');
  if (!hotel) {
    hotel = await Hotel.create({
      name: 'BLACKWOOD Luxury Hotel',
      slug: 'blackwood-luxury-hotel',
      description: 'Flagship single-property coastal luxury hotel on Marine Drive.',
      address: { street: '18 Marine Drive', city: 'Mumbai', country: 'India' },
      starRating: 5,
      approvalStatus: 'APPROVED',
      isActive: true,
    });
  }
  return hotel._id;
};

const formatAdminRoom = (room) => ({
  id: room._id.toString(),
  roomNumber: room.roomNumber,
  title: room.title,
  category: room.type,
  description: room.description,
  pricePerNight: room.pricePerNight,
  currency: room.currency,
  capacity: room.maxOccupancy,
  bedConfiguration: room.bedConfiguration,
  amenities: room.amenities || [],
  images: (room.images || []).map((i) => (typeof i === 'string' ? i : i.url)).filter(Boolean),
  status: room.status,
});

const listAllRooms = async () => {
  const hotelId = await getFlagshipHotelId();
  const rooms = await Room.find({ hotelId, isActive: true }).sort({ roomNumber: 1 });
  return rooms.map(formatAdminRoom);
};

const normalizeRoomImages = (rawImages = [], roomNumber) => {
  const urls = rawImages
    .map((item) => (typeof item === 'string' ? item.trim() : item?.url?.trim()))
    .filter(Boolean);
  const assets = urls.map((url, idx) => ({
    url,
    publicId: `manual-${roomNumber}-${idx}`,
    provider: 'local',
  }));
  return { urls, assets };
};

const createAdminRoom = async (payload) => {
  const hotelId = await getFlagshipHotelId();
  const normalizedNumber = String(payload.roomNumber).trim().toUpperCase();
  const duplicate = await Room.findOne({ hotelId, roomNumber: normalizedNumber, isActive: true });
  if (duplicate) {
    throw new ApiError(409, `Room ${normalizedNumber} already exists`);
  }

  const { urls, assets } = normalizeRoomImages(payload.images || [], normalizedNumber);

  const room = await Room.create({
    hotelId,
    roomNumber: normalizedNumber,
    title:
      payload.title ||
      `${payload.category === 'PREMIUM' ? 'Premium' : 'Deluxe'} Room ${normalizedNumber}`,
    type: payload.category,
    description: payload.description,
    pricePerNight: Number(payload.pricePerNight),
    maxOccupancy: Number(payload.capacity),
    bedConfiguration: payload.bedConfiguration || '1 King Bed',
    amenities: payload.amenities || [],
    images: urls,
    imageAssets: assets,
    status: payload.status || 'AVAILABLE',
    isActive: true,
  });

  return formatAdminRoom(room);
};

const updateAdminRoom = async (roomId, payload) => {
  const room = await Room.findOne({ _id: roomId, isActive: true });
  if (!room) {
    throw new ApiError(404, 'Room not found');
  }

  if (payload.roomNumber !== undefined && String(payload.roomNumber).trim()) {
    const nextNumber = String(payload.roomNumber).trim().toUpperCase();
    if (nextNumber !== room.roomNumber) {
      const duplicate = await Room.findOne({
        hotelId: room.hotelId,
        roomNumber: nextNumber,
        _id: { $ne: room._id },
        isActive: true,
      });
      if (duplicate) {
        throw new ApiError(409, `Room ${nextNumber} already exists`);
      }
      room.roomNumber = nextNumber;
    }
  }

  if (payload.title !== undefined && String(payload.title).trim()) {
    room.title = String(payload.title).trim();
  }
  if (payload.category !== undefined) room.type = payload.category;
  if (payload.description !== undefined) room.description = payload.description;
  if (payload.pricePerNight !== undefined) room.pricePerNight = Number(payload.pricePerNight);
  if (payload.capacity !== undefined) room.maxOccupancy = Number(payload.capacity);
  if (payload.bedConfiguration !== undefined && String(payload.bedConfiguration).trim()) {
    room.bedConfiguration = String(payload.bedConfiguration).trim();
  }
  if (Array.isArray(payload.amenities)) room.amenities = payload.amenities;
  if (payload.status !== undefined) room.status = payload.status;
  if (Array.isArray(payload.images)) {
    const { urls, assets } = normalizeRoomImages(payload.images, room.roomNumber);
    room.images = urls;
    room.imageAssets = assets;
  }

  await room.save();

  return formatAdminRoom(room);
};

const deleteAdminRoom = async (roomId) => {
  const activeBooking = await Booking.findOne({
    roomId,
    status: { $in: ACTIVE_BOOKING_STATUSES },
  });
  if (activeBooking) {
    throw new ApiError(409, 'Cannot delete room with active bookings');
  }

  const room = await Room.findOneAndUpdate(
    { _id: roomId, isActive: true },
    { $set: { isActive: false, status: 'INACTIVE' } },
    { returnDocument: 'after' }
  );
  if (!room) {
    throw new ApiError(404, 'Room not found');
  }
  return { id: room._id.toString(), deleted: true };
};

module.exports = {
  getOverviewAndAnalytics,
  listUsers,
  updateUserStatus,
  updateHotelStatus,
  listPayments,
  listReviews,
  getPlatformSettings,
  updatePlatformSettings,
  createReceptionist,
  updateReceptionist,
  listAllRooms,
  createAdminRoom,
  updateAdminRoom,
  deleteAdminRoom,
};
