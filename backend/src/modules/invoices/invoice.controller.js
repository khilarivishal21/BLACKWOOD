const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const invoiceService = require('./invoice.service');

const getOrGenerateForBooking = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.generateOrGetInvoice(req.params.bookingId, req.user);
  res.status(200).json(new ApiResponse(200, 'Invoice generated successfully', { invoice }));
});

const getInvoiceById = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.getInvoiceById(req.params.id, req.user);
  res.status(200).json(new ApiResponse(200, 'Invoice fetched successfully', { invoice }));
});

const listInvoices = asyncHandler(async (req, res) => {
  const data = await invoiceService.listInvoices(req.user, req.query);
  res.status(200).json(new ApiResponse(200, 'Invoices fetched successfully', data));
});

const downloadPdf = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.getInvoiceById(req.params.id, req.user);
  const pdfBuffer = await invoiceService.renderInvoicePdfBuffer(invoice);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${invoice.invoiceNumber}.pdf"`
  );
  res.setHeader('Content-Length', pdfBuffer.length);
  res.status(200).send(pdfBuffer);
});

module.exports = {
  getOrGenerateForBooking,
  getInvoiceById,
  listInvoices,
  downloadPdf,
};
