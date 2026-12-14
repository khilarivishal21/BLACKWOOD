const express = require('express');
const {
  authenticate,
  optionalAuthenticate,
  authorize,
} = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const reviewController = require('./review.controller');
const {
  reviewIdParamValidation,
  hotelIdParamValidation,
  createReviewValidation,
  updateReviewValidation,
  listHotelReviewsValidation,
  listPaginationValidation,
  moderateReviewValidation,
  reportReviewValidation,
} = require('./review.validation');

const router = express.Router();

// Static & specific routes MUST precede /:id
router.get(
  '/my-reviews',
  authenticate,
  listPaginationValidation,
  validateRequest,
  reviewController.listMyReviews
);

router.get(
  '/admin/pending',
  authenticate,
  authorize('ADMIN'),
  listPaginationValidation,
  validateRequest,
  reviewController.listPendingReviews
);

router.patch(
  '/admin/:id/moderate',
  authenticate,
  authorize('ADMIN'),
  moderateReviewValidation,
  validateRequest,
  reviewController.moderateReview
);

router.get(
  '/hotel/:hotelId/summary',
  hotelIdParamValidation,
  validateRequest,
  reviewController.getHotelRatingSummary
);

router.get(
  '/hotel/:hotelId',
  listHotelReviewsValidation,
  validateRequest,
  reviewController.listHotelReviews
);

router.post(
  '/',
  authenticate,
  createReviewValidation,
  validateRequest,
  reviewController.createReview
);

router.get(
  '/:id',
  optionalAuthenticate,
  reviewIdParamValidation,
  validateRequest,
  reviewController.getReviewById
);

router.patch(
  '/:id',
  authenticate,
  updateReviewValidation,
  validateRequest,
  reviewController.updateReview
);

router.delete(
  '/:id',
  authenticate,
  reviewIdParamValidation,
  validateRequest,
  reviewController.deleteReview
);

router.post(
  '/:id/report',
  authenticate,
  reportReviewValidation,
  validateRequest,
  reviewController.reportReview
);

module.exports = router;
