const ApiError = require('../../utils/ApiError');
const { ACTIVE_BOOKING_STATUSES } = require('../../utils/constants');
const User = require('../users/user.model');
const Hotel = require('../hotels/hotel.model');
const Room = require('../rooms/room.model');
const Booking = require('../bookings/booking.model');
const Payment = require('../payments/payment.model');
const Review = require('../reviews/review.model');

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
      createdAt: r.createdAt,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
};

module.exports = {
  getOverviewAndAnalytics,
  listUsers,
  updateUserStatus,
  updateHotelStatus,
  listPayments,
  listReviews,
};
