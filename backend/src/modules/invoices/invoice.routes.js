const express = require('express');
const { param, query } = require('express-validator');
const { authenticate, authorize } = require('../../middleware/auth.middleware');
const validateRequest = require('../../middleware/validateRequest');
const invoiceController = require('./invoice.controller');

const router = express.Router();

router.use(authenticate, authorize('CUSTOMER', 'RECEPTIONIST', 'ADMIN'));

router.get(
  '/',
  [
    query('search').optional().trim().isLength({ max: 80 }),
    query('status').optional().trim(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  validateRequest,
  invoiceController.listInvoices
);

router.get(
  '/booking/:bookingId',
  [param('bookingId').isMongoId().withMessage('Valid bookingId is required')],
  validateRequest,
  invoiceController.getOrGenerateForBooking
);

router.post(
  '/booking/:bookingId',
  [param('bookingId').isMongoId().withMessage('Valid bookingId is required')],
  validateRequest,
  invoiceController.getOrGenerateForBooking
);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Valid invoice ID is required')],
  validateRequest,
  invoiceController.getInvoiceById
);

router.get(
  '/:id/pdf',
  [param('id').isMongoId().withMessage('Valid invoice ID is required')],
  validateRequest,
  invoiceController.downloadPdf
);

module.exports = router;
