import { useState } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { downloadInvoicePdf } from '../services/invoiceService';
import { formatCurrency, formatDate } from '../utils/formatters';

export default function InvoiceModal({ invoice, onClose }) {
  const [downloading, setDownloading] = useState(false);
  const [pdfError, setPdfError] = useState('');

  if (!invoice) return null;

  const cur = invoice.billing?.currency || 'INR';

  const handleDownloadPdf = async () => {
    setDownloading(true);
    setPdfError('');
    try {
      await downloadInvoicePdf(invoice.id, invoice.invoiceNumber);
    } catch {
      setPdfError('Failed to download PDF invoice. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-start justify-center print:static print:bg-white print:p-0">
      <div className="w-full max-w-[794px] bg-[#FAF8F4] text-[#141416] rounded-2xl shadow-2xl overflow-hidden border border-[#C6A463]/40 print:shadow-none print:border-none print:rounded-none print:max-w-none">
        {/* Action Toolbar (hidden when printing) */}
        <div className="bg-[#141416] px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 print:hidden">
          <span className="text-xs uppercase tracking-[0.2em] text-[#C6A463]">
            Invoice Preview · {invoice.invoiceNumber}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-wider px-4 py-2 rounded-lg cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Generating PDF...' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 border border-[#C6A463]/50 text-[#F8F6F2] hover:bg-white/10 text-xs uppercase tracking-wider px-4 py-2 rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#C6A463]" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Invoice"
              className="p-2 text-[#D6D1C7] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {pdfError && (
          <div className="bg-red-100 border-b border-red-300 text-red-800 px-6 py-2 text-xs print:hidden">
            {pdfError}
          </div>
        )}

        {/* A4 Invoice Sheet */}
        <div className="p-6 sm:p-10 space-y-6 text-xs">
          {/* Hotel Branding Header */}
          <div className="bg-[#141416] text-[#F8F6F2] rounded-xl p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-serif-display tracking-[0.22em] text-[#C6A463]">
                {invoice.hotel?.name || 'BLACKWOOD'}
              </h2>
              <p className="text-[#D6D1C7] mt-1.5 max-w-sm leading-relaxed">
                {invoice.hotel?.address}
              </p>
              <p className="text-[#D6D1C7]/85 mt-1">
                {[invoice.hotel?.phone, invoice.hotel?.email].filter(Boolean).join(' · ')}
              </p>
              {invoice.hotel?.gstin && (
                <p className="text-[#C6A463] mt-1 font-medium">GSTIN: {invoice.hotel.gstin}</p>
              )}
            </div>
            <div className="sm:text-right">
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#F8F6F2]">
                Tax Invoice
              </p>
              <p className="text-[#C6A463] font-mono mt-1">{invoice.invoiceNumber}</p>
              <p className="text-[#D6D1C7]/80 mt-1">Issued: {formatDate(invoice.issuedAt)}</p>
            </div>
          </div>

          {/* Customer & Reservation Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E4E0D8] rounded-xl p-4 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9E7D41]">
                Billed To
              </p>
              <p className="text-sm font-semibold text-[#141416]">{invoice.customer?.name}</p>
              {invoice.customer?.email && (
                <p className="text-[#52525B]">{invoice.customer.email}</p>
              )}
              {invoice.customer?.phone && (
                <p className="text-[#52525B]">{invoice.customer.phone}</p>
              )}
            </div>

            <div className="bg-white border border-[#E4E0D8] rounded-xl p-4 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9E7D41]">
                Reservation &amp; Payment
              </p>
              <p className="text-[#141416]">
                <span className="text-[#52525B]">Booking ID:</span>{' '}
                <span className="font-semibold">{invoice.bookingReference}</span>
              </p>
              <p className="text-[#141416]">
                <span className="text-[#52525B]">Payment Status:</span>{' '}
                <span className="font-semibold">{invoice.payment?.paymentStatus}</span>
              </p>
              <p className="text-[#141416]">
                <span className="text-[#52525B]">Method:</span>{' '}
                <span className="uppercase">{invoice.payment?.paymentMethod || 'Pending'}</span>
              </p>
              {invoice.payment?.transactionId && (
                <p className="text-[#141416] font-mono text-[11px]">
                  Txn: {invoice.payment.transactionId}
                </p>
              )}
            </div>
          </div>

          {/* Room & Stay Strip */}
          <div className="bg-white border border-[#E4E0D8] rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E7D41]">
                Room
              </p>
              <p className="font-semibold text-[#141416] mt-1">
                Room {invoice.room?.roomNumber} ({invoice.room?.category})
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E7D41]">
                Check-In
              </p>
              <p className="font-semibold text-[#141416] mt-1">
                {formatDate(invoice.stay?.checkInDate)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E7D41]">
                Check-Out
              </p>
              <p className="font-semibold text-[#141416] mt-1">
                {formatDate(invoice.stay?.checkOutDate)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E7D41]">
                Stay &amp; Guests
              </p>
              <p className="font-semibold text-[#141416] mt-1">
                {invoice.stay?.nights} Night(s) · {invoice.stay?.guestsCount} Guest(s)
              </p>
            </div>
          </div>

          {/* Bill Breakdown Table */}
          <div className="bg-white border border-[#E4E0D8] rounded-xl overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-[#141416] text-[#F8F6F2] text-[10px] uppercase tracking-wider">
                <tr>
                  <th className="p-3.5">Description</th>
                  <th className="p-3.5 text-right">Rate / Night</th>
                  <th className="p-3.5 text-right">Nights</th>
                  <th className="p-3.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#E4E0D8]">
                  <td className="p-3.5 font-medium text-[#141416]">
                    {invoice.room?.title || 'Room Accommodation'} — Room {invoice.room?.roomNumber}
                  </td>
                  <td className="p-3.5 text-right text-[#141416]">
                    {formatCurrency(invoice.billing?.nightlyRate, cur)}
                  </td>
                  <td className="p-3.5 text-right text-[#141416]">{invoice.stay?.nights}</td>
                  <td className="p-3.5 text-right font-semibold text-[#141416]">
                    {formatCurrency(invoice.billing?.subtotal, cur)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="p-4 sm:p-5 flex justify-end">
              <div className="w-full sm:w-72 space-y-2">
                <div className="flex justify-between text-[#52525B]">
                  <span>Subtotal</span>
                  <span>{formatCurrency(invoice.billing?.subtotal, cur)}</span>
                </div>
                {invoice.billing?.taxAmount > 0 && (
                  <div className="flex justify-between text-[#52525B]">
                    <span>Applicable Taxes ({invoice.billing.taxRatePercent}%)</span>
                    <span>{formatCurrency(invoice.billing.taxAmount, cur)}</span>
                  </div>
                )}
                {invoice.billing?.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatCurrency(invoice.billing.discountAmount, cur)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm text-[#141416] pt-2 border-t border-[#E4E0D8]">
                  <span>Final Payable</span>
                  <span>{formatCurrency(invoice.billing?.totalAmount, cur)}</span>
                </div>
                <div className="flex justify-between text-[#52525B]">
                  <span>Amount Paid</span>
                  <span>{formatCurrency(invoice.billing?.amountPaid, cur)}</span>
                </div>
                <div className="flex justify-between font-bold text-[#9E7D41] pt-1 border-t border-[#E4E0D8]">
                  <span>Balance Due</span>
                  <span>{formatCurrency(invoice.billing?.balanceDue, cur)}</span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-center text-[11px] text-[#52525B] pt-2 border-t border-[#E4E0D8]">
            This is a computer-generated invoice issued by {invoice.hotel?.name || 'BLACKWOOD'}.
            Thank you for choosing BLACKWOOD.
          </p>
        </div>
      </div>
    </div>
  );
}
