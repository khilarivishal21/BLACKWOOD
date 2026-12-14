const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const reviewService = require('./review.service');

const createReview = asyncHandler(async (req, res) => {
  const review = await reviewService.createReview(req.user, req.body);
  res
    .status(201)
    .json(new ApiResponse(201, 'Review submitted and pending moderation', { review }));
});

const getReviewById = asyncHandler(async (req, res) => {
  const review = await reviewService.getReviewById(req.params.id, req.user || null);
  res.status(200).json(new ApiResponse(200, 'Review fetched successfully', { review }));
});

const listHotelReviews = asyncHandler(async (req, res) => {
  const result = await reviewService.listHotelReviews(req.params.hotelId, req.query);
  res.status(200).json(new ApiResponse(200, 'Hotel reviews fetched successfully', result));
});

const getHotelRatingSummary = asyncHandler(async (req, res) => {
  const summary = await reviewService.getHotelRatingSummary(req.params.hotelId);
  res.status(200).json(new ApiResponse(200, 'Hotel rating summary fetched', summary));
});

const listMyReviews = asyncHandler(async (req, res) => {
  const result = await reviewService.listMyReviews(req.user.id, req.query);
  res.status(200).json(new ApiResponse(200, 'User reviews fetched successfully', result));
});

const updateReview = asyncHandler(async (req, res) => {
  const review = await reviewService.updateReview(req.params.id, req.user, req.body);
  res.status(200).json(new ApiResponse(200, 'Review updated successfully', { review }));
});

const deleteReview = asyncHandler(async (req, res) => {
  const result = await reviewService.deleteReview(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, 'Review deleted successfully', result));
});

const listPendingReviews = asyncHandler(async (req, res) => {
  const result = await reviewService.listPendingReviews(req.query);
  res.status(200).json(new ApiResponse(200, 'Pending reviews fetched', result));
});

const moderateReview = asyncHandler(async (req, res) => {
  const result = await reviewService.moderateReview(req.params.id, req.user, req.body);
  res
    .status(200)
    .json(
      new ApiResponse(200, `Review ${result.review.status.toLowerCase()}`, result)
    );
});

const reportReview = asyncHandler(async (req, res) => {
  const result = await reviewService.reportReview(req.params.id, req.user, req.body.reason);
  res.status(200).json(new ApiResponse(200, 'Review reported for moderation', result));
});

module.exports = {
  createReview,
  getReviewById,
  listHotelReviews,
  getHotelRatingSummary,
  listMyReviews,
  updateReview,
  deleteReview,
  listPendingReviews,
  moderateReview,
  reportReview,
};
