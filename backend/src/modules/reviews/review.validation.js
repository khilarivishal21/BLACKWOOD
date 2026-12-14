const { body, param, query } = require('express-validator');

const protectedReviewFields = [
  'userId',
  'status',
  'moderatedBy',
  'moderatedAt',
  'moderationReason',
  'isVisible',
];

const blockProtectedFields = (extra = []) =>
  [...protectedReviewFields, ...extra].map((field) =>
    body(field).not().exists().withMessage(`Cannot set protected field: ${field}`)
  );

const reviewIdParamValidation = [
  param('id').isMongoId().withMessage('Valid review ID is required'),
];

const hotelIdParamValidation = [
  param('hotelId').isMongoId().withMessage('Valid hotelId is required'),
];

const createReviewValidation = [
  ...blockProtectedFields(),
  body('bookingId').isMongoId().withMessage('Valid bookingId is required'),
  body('hotelId').optional().isMongoId().withMessage('Valid hotelId is required'),
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be an integer between 1 and 5'),
  body('title')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Review title cannot exceed 100 characters'),
  body('comment')
    .optional()
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Review comment must be between 10 and 1000 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Review description must be between 10 and 1000 characters'),
  body().custom((value) => {
    const text = (value.comment || value.description || '').trim();
    if (text.length < 10) {
      throw new Error('Review comment/description is required (10–1000 characters)');
    }
    return true;
  }),
];

const updateReviewValidation = [
  ...reviewIdParamValidation,
  ...blockProtectedFields(['bookingId', 'hotelId']),
  body('rating')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be an integer between 1 and 5'),
  body('title')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Review title cannot exceed 100 characters'),
  body('comment')
    .optional()
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Review comment must be between 10 and 1000 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Review description must be between 10 and 1000 characters'),
];

const listHotelReviewsValidation = [
  ...hotelIdParamValidation,
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be 1–50'),
  query('sortBy')
    .optional()
    .isIn(['newest', 'oldest', 'highest_rating'])
    .withMessage('sortBy must be newest, oldest, or highest_rating'),
];

const listPaginationValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be 1–50'),
];

const moderateReviewValidation = [
  ...reviewIdParamValidation,
  body('status')
    .isIn(['APPROVED', 'REJECTED'])
    .withMessage('Moderation status must be APPROVED or REJECTED'),
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Moderation reason cannot exceed 300 characters'),
];

const reportReviewValidation = [
  ...reviewIdParamValidation,
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Report reason is required')
    .isLength({ min: 5, max: 300 })
    .withMessage('Report reason must be 5–300 characters'),
];

module.exports = {
  reviewIdParamValidation,
  hotelIdParamValidation,
  createReviewValidation,
  updateReviewValidation,
  listHotelReviewsValidation,
  listPaginationValidation,
  moderateReviewValidation,
  reportReviewValidation,
};
