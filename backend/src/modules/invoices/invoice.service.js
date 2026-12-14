const crypto = require('crypto');
const PDFDocument = require('pdfkit');
const ApiError = require('../../utils/ApiError');
const { calculateNights } = require('../../utils/validators');
const Booking = require('../bookings/booking.model');
const Hotel = require('../hotels/hotel.model');
const Payment = require('../payments/payment.model');
const Invoice = require('./invoice.model');

const roundCurrency = (amount) => Math.round(Number(amount || 0) * 100) / 100;

const generateInvoiceNumber = (date = new Date()) => {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `INV-${yyyy}${mm}${dd}-${suffix}`;
};

const formatAddress = (addressObj) => {
  if (!addressObj) return 'Address not configured';
  return [
    addressObj.street,
    addressObj.city,
    addressObj.state,
    addressObj.postalCode,
    addressObj.country,
  ]
    .filter(Boolean)
    .join(', ');
};

const formatMoney = (amount, currency = 'INR') => {
  const val = Number(amount || 0);
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val);
  } catch {
    return `${currency} ${val.toFixed(2)}`;
  }
};

const formatShortDate = (d) => {
  if (!d) return '—';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  });
};

const formatInvoice = (doc) => ({
  id: doc._id.toString(),
  invoiceNumber: doc.invoiceNumber,
  bookingId: doc.bookingId.toString(),
  bookingReference: doc.bookingReference,
  userId: doc.userId.toString(),
  hotel: doc.hotelSnapshot,
  customer: doc.customerSnapshot,
  room: doc.roomSnapshot,
  stay: doc.stayDetails,
  billing: doc.billing,
  payment: doc.paymentSummary,
  invoiceStatus: doc.invoiceStatus,
  issuedAt: doc.issuedAt,
});

const assertInvoiceAccess = (bookingOrInvoiceUserId, actor) => {
  if (['ADMIN', 'RECEPTIONIST'].includes(actor.role)) return;
  if (bookingOrInvoiceUserId.toString() === actor.id) return;
  throw new ApiError(403, 'You are not authorized to access this invoice');
};

const computeBillingAndPaymentState = (booking, payments = []) => {
  const nights = calculateNights(booking.checkInDate, booking.checkOutDate) || booking.nights || 1;
  const nightlyRate = roundCurrency(booking.pricePerNightSnapshot || 0);
  const subtotal = roundCurrency(nightlyRate * nights);
  const taxAmount = roundCurrency(booking.taxAmount || 0);
  const taxRatePercent = subtotal > 0 ? roundCurrency((taxAmount / subtotal) * 100) : 0;
  const totalAmount = roundCurrency(booking.totalAmount || subtotal + taxAmount);
  const discountAmount = roundCurrency(Math.max(0, subtotal + taxAmount - totalAmount));

  const successfulPayments = payments.filter((p) =>
    ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(String(p.status).toUpperCase())
  );
  const grossPaid = successfulPayments.reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const totalRefunded = successfulPayments.reduce(
    (acc, p) => acc + Number(p.refundedAmount || 0),
    0
  );
  const amountPaid = roundCurrency(Math.max(0, grossPaid - totalRefunded));
  const balanceDue = roundCurrency(Math.max(0, totalAmount - amountPaid));

  const latestSuccessful = successfulPayments[0] || null;
  const latestPayment = payments[0] || null;
  const latestFailed =
    latestPayment && String(latestPayment.status).toUpperCase() === 'FAILED' ? latestPayment : null;

  let paymentStatus = 'PENDING';
  let invoiceStatus = 'ISSUED';

  if (totalRefunded > 0 && amountPaid === 0) {
    paymentStatus = 'REFUNDED';
    invoiceStatus = 'REFUNDED';
  } else if (amountPaid >= totalAmount && totalAmount > 0) {
    paymentStatus = 'PAID';
    invoiceStatus = 'PAID';
  } else if (amountPaid > 0 && amountPaid < totalAmount) {
    paymentStatus = totalRefunded > 0 ? 'PARTIALLY_REFUNDED' : 'PARTIALLY_PAID';
    invoiceStatus = 'PARTIALLY_PAID';
  } else if (String(booking.status).toUpperCase() === 'CANCELLED') {
    paymentStatus = latestFailed ? 'FAILED' : 'PENDING';
    invoiceStatus = 'CANCELLED';
  } else if (latestFailed) {
    paymentStatus = 'FAILED';
    invoiceStatus = 'ISSUED';
  }

  return {
    nights,
    billing: {
      nightlyRate,
      subtotal,
      taxAmount,
      taxRatePercent,
      discountAmount,
      totalAmount,
      amountPaid,
      balanceDue,
      currency: booking.currency || 'INR',
    },
    paymentSummary: {
      paymentStatus,
      paymentMethod: latestSuccessful?.method || latestPayment?.method || null,
      transactionId:
        latestSuccessful?.transactionId ||
        latestSuccessful?.gatewayPaymentId ||
        latestPayment?.transactionId ||
        null,
      paidAt: latestSuccessful?.paidAt || null,
    },
    invoiceStatus,
  };
};

const generateOrGetInvoice = async (bookingId, actor) => {
  const booking = await Booking.findById(bookingId)
    .populate('userId', 'fullName email phone')
    .populate('roomId', 'roomNumber title type');

  if (!booking) {
    throw new ApiError(404, 'Booking not found');
  }

  assertInvoiceAccess(booking.userId?._id || booking.userId, actor);

  if (!booking.roomId) {
    throw new ApiError(400, 'Room details are missing for this booking');
  }

  const [hotel, payments] = await Promise.all([
    Hotel.findById(booking.hotelId).select('name address contactPhone contactEmail'),
    Payment.find({ bookingId: booking._id }).sort({ createdAt: -1 }),
  ]);

  const computed = computeBillingAndPaymentState(booking, payments);

  const hotelSnapshot = {
    name: hotel?.name || 'BLACKWOOD',
    address: hotel ? formatAddress(hotel.address) : 'Address not configured',
    phone: hotel?.contactPhone || null,
    email: hotel?.contactEmail || null,
    gstin: process.env.HOTEL_GSTIN ? String(process.env.HOTEL_GSTIN).trim() : null,
  };

  const customerSnapshot = {
    name: booking.guestDetails?.fullName || booking.userId?.fullName || 'Guest',
    email: booking.guestDetails?.email || booking.userId?.email || null,
    phone: booking.guestDetails?.phone || booking.userId?.phone || null,
  };

  const roomSnapshot = {
    roomNumber: booking.roomId.roomNumber,
    category: booking.roomId.type,
    title: booking.roomId.title,
  };

  const stayDetails = {
    checkInDate: booking.checkInDate,
    checkOutDate: booking.checkOutDate,
    nights: computed.nights,
    guestsCount: booking.guestsCount,
  };

  try {
    const existing = await Invoice.findOne({ bookingId: booking._id });
    if (existing) {
      // Preserve historical snapshot & invoiceNumber while keeping payment/balance state synced
      existing.billing.amountPaid = computed.billing.amountPaid;
      existing.billing.balanceDue = computed.billing.balanceDue;
      existing.paymentSummary = computed.paymentSummary;
      existing.invoiceStatus = computed.invoiceStatus;
      await existing.save();
      return formatInvoice(existing);
    }

    const created = await Invoice.create({
      invoiceNumber: generateInvoiceNumber(),
      bookingId: booking._id,
      bookingReference: booking.bookingReference,
      userId: booking.userId?._id || booking.userId,
      hotelSnapshot,
      customerSnapshot,
      roomSnapshot,
      stayDetails,
      billing: computed.billing,
      paymentSummary: computed.paymentSummary,
      invoiceStatus: computed.invoiceStatus,
      issuedAt: new Date(),
    });

    return formatInvoice(created);
  } catch (err) {
    if (err.code === 11000) {
      const concurrentDoc = await Invoice.findOne({ bookingId: booking._id });
      if (concurrentDoc) return formatInvoice(concurrentDoc);
    }
    throw err;
  }
};

const getInvoiceById = async (invoiceId, actor) => {
  const doc = await Invoice.findById(invoiceId);
  if (!doc) {
    throw new ApiError(404, 'Invoice not found');
  }
  assertInvoiceAccess(doc.userId, actor);
  return formatInvoice(doc);
};

const listInvoices = async (actor, query = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 50);

  const filter = {};
  if (actor.role === 'CUSTOMER') {
    filter.userId = actor.id;
  }
  if (query.status) {
    filter['paymentSummary.paymentStatus'] = String(query.status).toUpperCase();
  }
  if (query.search) {
    const safe = new RegExp(
      String(query.search.trim()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
    filter.$or = [
      { invoiceNumber: safe },
      { bookingReference: safe },
      { 'customerSnapshot.name': safe },
    ];
  }

  const [items, total] = await Promise.all([
    Invoice.find(filter)
      .sort({ issuedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Invoice.countDocuments(filter),
  ]);

  return {
    items: items.map(formatInvoice),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

const renderInvoicePdfBuffer = (invoice) =>
  new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 44 });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width - 88;
      const charcoal = '#141416';
      const gold = '#9E7D41';
      const muted = '#52525B';
      const border = '#E4E0D8';
      const ivory = '#FAF8F4';

      // Header Banner
      doc.rect(44, 44, pageWidth, 86).fill(charcoal);
      doc
        .fillColor('#C6A463')
        .font('Helvetica-Bold')
        .fontSize(20)
        .text('BLACKWOOD', 62, 60, { characterSpacing: 3 });
      doc
        .fillColor('#D6D1C7')
        .font('Helvetica')
        .fontSize(9)
        .text(invoice.hotel.address, 62, 86, { width: 300 });
      const contactLine = [invoice.hotel.phone, invoice.hotel.email].filter(Boolean).join('  |  ');
      if (contactLine) {
        doc.text(contactLine, 62, 100, { width: 320 });
      }
      if (invoice.hotel.gstin) {
        doc.text(`GSTIN: ${invoice.hotel.gstin}`, 62, 113);
      }

      doc
        .fillColor('#F8F6F2')
        .font('Helvetica-Bold')
        .fontSize(14)
        .text('TAX INVOICE', 44, 62, { width: pageWidth - 18, align: 'right' });
      doc
        .fillColor('#C6A463')
        .font('Helvetica')
        .fontSize(9)
        .text(invoice.invoiceNumber, 44, 82, { width: pageWidth - 18, align: 'right' });
      doc
        .fillColor('#D6D1C7')
        .text(`Issued: ${formatShortDate(invoice.issuedAt)}`, 44, 96, {
          width: pageWidth - 18,
          align: 'right',
        });

      // Two-Column Info Boxes: Billed To + Reservation Metadata
      let y = 148;
      const colW = (pageWidth - 16) / 2;

      doc.rect(44, y, colW, 92).fillAndStroke(ivory, border);
      doc.rect(44 + colW + 16, y, colW, 92).fillAndStroke(ivory, border);

      doc
        .fillColor(gold)
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('BILLED TO', 56, y + 12);
      doc
        .fillColor(charcoal)
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text(invoice.customer.name, 56, y + 26, { width: colW - 24 });
      doc.fillColor(muted).font('Helvetica').fontSize(9);
      if (invoice.customer.email) doc.text(invoice.customer.email, 56, y + 44, { width: colW - 24 });
      if (invoice.customer.phone) doc.text(invoice.customer.phone, 56, y + 58, { width: colW - 24 });

      const rightX = 44 + colW + 28;
      doc
        .fillColor(gold)
        .font('Helvetica-Bold')
        .fontSize(8)
        .text('RESERVATION & PAYMENT', rightX, y + 12);
      doc.fillColor(charcoal).font('Helvetica').fontSize(9);
      doc.text(`Booking ID: ${invoice.bookingReference}`, rightX, y + 28);
      doc.text(`Payment Status: ${invoice.payment.paymentStatus}`, rightX, y + 43);
      doc.text(
        `Method: ${(invoice.payment.paymentMethod || 'Pending').toUpperCase()}`,
        rightX,
        y + 58
      );
      if (invoice.payment.transactionId) {
        doc.text(`Txn Ref: ${invoice.payment.transactionId}`, rightX, y + 73, {
          width: colW - 24,
        });
      }

      // Room & Stay Summary Strip
      y = 256;
      doc.rect(44, y, pageWidth, 56).fillAndStroke('#FFFFFF', border);
      const qW = pageWidth / 4;
      const stayCols = [
        ['ROOM', `Room ${invoice.room.roomNumber} (${invoice.room.category})`],
        ['CHECK-IN', formatShortDate(invoice.stay.checkInDate)],
        ['CHECK-OUT', formatShortDate(invoice.stay.checkOutDate)],
        ['OCCUPANCY', `${invoice.stay.nights} Night(s) · ${invoice.stay.guestsCount} Guest(s)`],
      ];
      stayCols.forEach(([label, val], idx) => {
        const x = 56 + idx * qW;
        doc.fillColor(gold).font('Helvetica-Bold').fontSize(7.5).text(label, x, y + 12);
        doc
          .fillColor(charcoal)
          .font('Helvetica-Bold')
          .fontSize(9)
          .text(val, x, y + 26, { width: qW - 14 });
      });

      // Charges Table
      y = 332;
      doc.rect(44, y, pageWidth, 26).fill(charcoal);
      doc.fillColor('#F8F6F2').font('Helvetica-Bold').fontSize(8.5);
      doc.text('DESCRIPTION', 56, y + 8, { width: 220 });
      doc.text('RATE / NIGHT', 280, y + 8, { width: 85, align: 'right' });
      doc.text('NIGHTS', 370, y + 8, { width: 55, align: 'right' });
      doc.text('AMOUNT', 430, y + 8, { width: pageWidth - 398, align: 'right' });

      y += 26;
      const cur = invoice.billing.currency;
      doc.rect(44, y, pageWidth, 34).fillAndStroke('#FFFFFF', border);
      doc.fillColor(charcoal).font('Helvetica').fontSize(9.5);
      doc.text(
        `${invoice.room.title || 'Luxury Accommodation'} — Room ${invoice.room.roomNumber}`,
        56,
        y + 11,
        { width: 220 }
      );
      doc.text(formatMoney(invoice.billing.nightlyRate, cur), 280, y + 11, {
        width: 85,
        align: 'right',
      });
      doc.text(String(invoice.stay.nights), 370, y + 11, { width: 55, align: 'right' });
      doc.text(formatMoney(invoice.billing.subtotal, cur), 430, y + 11, {
        width: pageWidth - 398,
        align: 'right',
      });

      // Totals Summary Block
      y += 50;
      const summaryX = 44 + pageWidth - 240;
      const drawSummaryRow = (label, value, bold = false, accent = false) => {
        doc
          .fillColor(accent ? gold : bold ? charcoal : muted)
          .font(bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(bold ? 10 : 9)
          .text(label, summaryX, y, { width: 120 });
        doc
          .fillColor(accent ? gold : charcoal)
          .font(bold ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(bold ? 10 : 9)
          .text(value, summaryX + 120, y, { width: 120, align: 'right' });
        y += 18;
      };

      drawSummaryRow('Subtotal', formatMoney(invoice.billing.subtotal, cur));
      if (invoice.billing.taxAmount > 0) {
        drawSummaryRow(
          `Applicable Taxes (${invoice.billing.taxRatePercent}%)`,
          formatMoney(invoice.billing.taxAmount, cur)
        );
      }
      if (invoice.billing.discountAmount > 0) {
        drawSummaryRow('Discount', `-${formatMoney(invoice.billing.discountAmount, cur)}`);
      }
      doc.moveTo(summaryX, y - 4).lineTo(summaryX + 240, y - 4).strokeColor(border).stroke();
      y += 4;
      drawSummaryRow('Final Payable', formatMoney(invoice.billing.totalAmount, cur), true);
      drawSummaryRow('Amount Paid', formatMoney(invoice.billing.amountPaid, cur));
      drawSummaryRow('Balance Due', formatMoney(invoice.billing.balanceDue, cur), true, true);

      // Footer
      const footerY = doc.page.height - 84;
      doc.moveTo(44, footerY).lineTo(44 + pageWidth, footerY).strokeColor(border).stroke();
      doc
        .fillColor(muted)
        .font('Helvetica')
        .fontSize(8)
        .text(
          'This is a computer-generated invoice issued by BLACKWOOD. Thank you for staying with us.',
          44,
          footerY + 12,
          { width: pageWidth, align: 'center' }
        );

      doc.end();
    } catch (err) {
      reject(new ApiError(500, `Failed to generate invoice PDF: ${err.message}`));
    }
  });

module.exports = {
  generateOrGetInvoice,
  getInvoiceById,
  listInvoices,
  renderInvoicePdfBuffer,
  computeBillingAndPaymentState,
};
