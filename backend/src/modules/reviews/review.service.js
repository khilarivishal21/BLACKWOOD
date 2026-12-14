const mongoose = require('mongoose');
const ApiError = require('../../utils/ApiError');
const { runInTransaction } = require('../../utils/transaction');
const Booking = require('../bookings/booking.model');
const Hotel = require('../hotels/hotel.model');
const Review = require('./review.model');

const formatReview = (review) => ({
  id: review._id.toString(),
  hotelId: review.hotelId.toString(),
  userId: review.userId?._id ? review.userId._id.toString() : review.userId.toString(),
  ...(review.userId?.fullName ? { authorName: review.userId.fullName } : {}),
  bookingId: review.bookingId.toString(),
  rating: review.rating,
  title: review.title || null,
  comment: review.comment,
  description: review.comment,
  status: review.status,
  moderationReason: review.moderationReason || null,
  moderatedAt: review.moderatedAt || null,
  createdAt: review.createdAt,
  updatedAt: review.updatedAt,
});

const isCompletedBooking = (booking) => {
  const status = booking.status;
  if (status === 'CHECKED_OUT' || status === 'checked_out') {
    return true;
  }
  if (status === 'CONFIRMED' || status === 'confirmed') {
    return booking.checkOutDate <= new Date();
  }
  return false;
};

const computeHotelRatingStats = async (hotelId, session = null) => {
  const pipeline = [
    {
      $match: {
        hotelId: new mongoose.Types.ObjectId(hotelId),
        status: 'APPROVED',
        isVisible: true,
      },
    },
    {
      $group: {
        _id: '$rating',
        count: { $sum: 1 },
      },
    },
  ];

  const agg = session
    ? await Review.aggregate(pipeline).session(session)
    : await Review.aggregate(pipeline);

  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let totalReviews = 0;
  let weightedSum = 0;

  for (const row of agg) {
    const star = Number(row._id);
    if (distribution[star] !== undefined) {
      distribution[star] = row.count;
      totalReviews += row.count;
      weightedSum += star * row.count;
    }
  }

  const averageRating =
    totalReviews > 0 ? Math.round((weightedSum / totalReviews) * 100) / 100 : 0;

  return { averageRating, totalReviews, distribution };
};

const recalculateHotelRating = async (hotelId, session = null) => {
  const stats = await computeHotelRatingStats(hotelId, session);
  await Hotel.updateOne(
    { _id: hotelId },
    {
      $set: {
        averageRating: stats.averageRating,
        totalReviews: stats.totalReviews,
      },
    },
    session ? { session } : undefined
  );
  return stats;
};

const createReview = async (actor, payload) => {
  const commentText = (payload.comment || payload.description || '').trim();

  try {
    const review = await runInTransaction(async (session) => {
      const booking = await Booking.findById(payload.bookingId).session(session);
      if (!booking) {
        throw new ApiError(404, 'Booking not found');
      }

      if (booking.userId.toString() !== actor.id) {
        throw new ApiError(403, 'You can only review your own bookings');
      }

      if (payload.hotelId && booking.hotelId.toString() !== payload.hotelId) {
        throw new ApiError(400, 'Booking does not belong to the specified hotel');
      }

      if (!isCompletedBooking(booking)) {
        throw new ApiError(
          409,
          'Only completed stays can be reviewed (cancelled, pending, or active stays are ineligible)'
        );
      }

      const hotel = await Hotel.findById(booking.hotelId).session(session);
      if (!hotel) {
        throw new ApiError(404, 'Hotel not found');
      }

      if (hotel.ownerId && hotel.ownerId.toString() === actor.id) {
        throw new ApiError(403, 'Hotel owners cannot review their own properties');
      }

      const existing = await Review.findOne({ bookingId: booking._id }).session(session);
      if (existing) {
        throw new ApiError(409, 'A review has already been submitted for this booking');
      }

      const [doc] = await Review.create(
        [
          {
            hotelId: booking.hotelId,
            userId: actor.id,
            bookingId: booking._id,
            rating: Number(payload.rating),
            title: payload.title,
            comment: commentText,
            status: 'PENDING',
            isVisible: true,
          },
        ],
        { session }
      );

      return doc;
    });

    return formatReview(review);
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.bookingId) {
      throw new ApiError(409, 'A review has already been submitted for this booking');
    }
    throw err;
  }
};

const getReviewById = async (reviewId, actor = null) => {
  const review = await Review.findById(reviewId).populate('userId', 'fullName');
  if (!review) {
    throw new ApiError(404, 'Review not found');
  }

  const isPublic = review.status === 'APPROVED' && review.isVisible;
  const authorId = review.userId?._id ? review.userId._id.toString() : review.userId.toString();
  const isAuthorOrAdmin = actor && (actor.role === 'ADMIN' || authorId === actor.id);

  if (!isPublic && !isAuthorOrAdmin) {
    throw new ApiError(404, 'Review not found');
  }

  return formatReview(review);
};

const listHotelReviews = async (hotelId, queryParams) => {
  const hotel = await Hotel.findById(hotelId).select('_id');
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }

  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 10, 1), 50);
  const skip = (page - 1) * limit;

  const sortMap = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    highest_rating: { rating: -1, createdAt: -1 },
  };
  const sort = sortMap[queryParams.sortBy] || sortMap.newest;

  const filter = { hotelId, status: 'APPROVED', isVisible: true };

  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate('userId', 'fullName')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Review.countDocuments(filter),
  ]);

  return {
    items: items.map(formatReview),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const listMyReviews = async (userId, queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 10, 1), 50);
  const skip = (page - 1) * limit;

  const filter = { userId };

  const [items, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Review.countDocuments(filter),
  ]);

  return {
    items: items.map(formatReview),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const updateReview = async (reviewId, actor, payload) => {
  return runInTransaction(async (session) => {
    const review = await Review.findById(reviewId).session(session);
    if (!review) {
      throw new ApiError(404, 'Review not found');
    }

    if (review.userId.toString() !== actor.id) {
      throw new ApiError(403, 'You can only update your own reviews');
    }

    if (payload.rating !== undefined) review.rating = Number(payload.rating);
    if (payload.title !== undefined) review.title = payload.title;
    const commentText = payload.comment ?? payload.description;
    if (commentText !== undefined) review.comment = String(commentText).trim();

    await review.save({ session });

    if (review.status === 'APPROVED') {
      await recalculateHotelRating(review.hotelId, session);
    }

    return formatReview(review);
  });
};

const deleteReview = async (reviewId, actor) => {
  return runInTransaction(async (session) => {
    const review = await Review.findById(reviewId).session(session);
    if (!review) {
      throw new ApiError(404, 'Review not found');
    }

    if (actor.role !== 'ADMIN' && review.userId.toString() !== actor.id) {
      throw new ApiError(403, 'You are not authorized to delete this review');
    }

    const hotelId = review.hotelId;
    const wasApproved = review.status === 'APPROVED';

    await Review.deleteOne({ _id: review._id }, { session });

    if (wasApproved) {
      await recalculateHotelRating(hotelId, session);
    }

    return { deleted: true, id: review._id.toString() };
  });
};

const listPendingReviews = async (queryParams) => {
  const page = Math.max(parseInt(queryParams.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(queryParams.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const filter = { status: 'PENDING' };

  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate('userId', 'fullName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Review.countDocuments(filter),
  ]);

  return {
    items: items.map(formatReview),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const moderateReview = async (reviewId, adminActor, { status, reason }) => {
  if (status === 'REJECTED' && !reason) {
    throw new ApiError(400, 'Moderation reason is required when rejecting a review');
  }

  return runInTransaction(async (session) => {
    const review = await Review.findById(reviewId).session(session);
    if (!review) {
      throw new ApiError(404, 'Review not found');
    }

    review.status = status;
    review.moderatedBy = adminActor.id;
    review.moderatedAt = new Date();
    review.moderationReason = status === 'REJECTED' ? reason : undefined;

    await review.save({ session });
    const stats = await recalculateHotelRating(review.hotelId, session);

    return {
      review: formatReview(review),
      hotelRatingStats: stats,
    };
  });
};

const getHotelRatingSummary = async (hotelId) => {
  const hotel = await Hotel.findById(hotelId).select('_id');
  if (!hotel) {
    throw new ApiError(404, 'Hotel not found');
  }
  const stats = await computeHotelRatingStats(hotelId);
  return {
    hotelId: hotel._id.toString(),
    ...stats,
  };
};

const reportReview = async (reviewId, actor, reason) => {
  const review = await Review.findById(reviewId);
  if (!review || review.status !== 'APPROVED') {
    throw new ApiError(404, 'Review not found');
  }

  if (review.userId.toString() === actor.id) {
    throw new ApiError(400, 'You cannot report your own review');
  }

  const alreadyReported = (review.reportedBy || []).some(
    (id) => id.toString() === actor.id
  );
  if (alreadyReported) {
    throw new ApiError(409, 'You have already reported this review');
  }

  review.reportedBy = [...(review.reportedBy || []), actor.id];
  review.reportReasons = [
    ...(review.reportReasons || []),
    { userId: actor.id, reason, createdAt: new Date() },
  ];
  review.reportCount = review.reportedBy.length;
  await review.save();

  return {
    id: review._id.toString(),
    reportCount: review.reportCount,
  };
};

module.exports = {
  createReview,
  getReviewById,
  listHotelReviews,
  listMyReviews,
  updateReview,
  deleteReview,
  listPendingReviews,
  moderateReview,
  getHotelRatingSummary,
  reportReview,
  recalculateHotelRating,
};
