import { useCallback, useEffect, useState } from 'react';
import { CreditCard, FileText } from 'lucide-react';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import InvoiceModal from '../../components/InvoiceModal';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import Toast from '../../components/Toast';
import {
  getDeskPayments,
  getReceptionReservations,
  getReservationReceipt,
  recordOfflinePayment,
} from '../../services/receptionService';
import { extractErrorMessage, formatCurrency, formatDate } from '../../utils/formatters';

export default function ReceptionPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [unpaidBookings, setUnpaidBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [offlineForm, setOfflineForm] = useState({
    bookingId: '',
    paymentMethod: 'pay_at_hotel',
    transactionId: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [payData, resData] = await Promise.all([
        getDeskPayments({ limit: 30 }),
        getReceptionReservations({ limit: 50 }),
      ]);
      setPayments(payData.items || []);
      setUnpaidBookings(
        (resData.items || []).filter(
          (b) => b.paymentStatus !== 'PAID' && !['CANCELLED', 'EXPIRED'].includes(b.bookingStatus)
        )
      );
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      await recordOfflinePayment({
        bookingId: offlineForm.bookingId,
        paymentMethod: offlineForm.paymentMethod,
        ...(offlineForm.transactionId ? { transactionId: offlineForm.transactionId } : {}),
      });
      setToast({ message: 'Offline payment recorded and booking confirmed.', type: 'success' });
      setOfflineForm({ bookingId: '', paymentMethod: 'pay_at_hotel', transactionId: '' });
      await loadData();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
    }
  };

  const viewReceipt = async (bookingId) => {
    try {
      const data = await getReservationReceipt(bookingId);
      setReceipt(data);
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Front Desk Billing</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">
          Payments &amp; Receipts
        </h1>
      </div>

      {/* Record Authorized Offline Payment */}
      <form
        onSubmit={handleRecordPayment}
        className="bg-[#18181B] border border-[#C6A463]/30 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-[10px] uppercase tracking-wider text-[#C6A463] mb-1.5">
            Pending Reservation
          </label>
          <select
            value={offlineForm.bookingId}
            onChange={(e) => setOfflineForm((p) => ({ ...p, bookingId: e.target.value }))}
            required
            className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-[#F8F6F2]"
          >
            <option value="">Select unpaid booking...</option>
            {unpaidBookings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.bookingReference} · {formatCurrency(b.totalAmount, b.currency)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] uppercase tracking-wider text-[#C6A463] mb-1.5">
            Desk Method
          </label>
          <select
            value={offlineForm.paymentMethod}
            onChange={(e) => setOfflineForm((p) => ({ ...p, paymentMethod: e.target.value }))}
            className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-[#F8F6F2]"
          >
            <option value="pay_at_hotel">Cash / Pay at Hotel</option>
            <option value="card">POS Card Terminal</option>
            <option value="upi">Desk UPI</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] uppercase tracking-wider text-[#C6A463] mb-1.5">
            Reference (optional)
          </label>
          <input
            type="text"
            placeholder="POS-REF-123"
            value={offlineForm.transactionId}
            onChange={(e) => setOfflineForm((p) => ({ ...p, transactionId: e.target.value }))}
            className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-[#F8F6F2]"
          />
        </div>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-wider py-2.5 px-4 rounded-xl cursor-pointer"
        >
          <CreditCard className="w-4 h-4" />
          Record Payment
        </button>
      </form>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <LoadingSpinner label="Loading Desk Payments" />
      ) : payments.length === 0 ? (
        <EmptyState title="No payments recorded" description="Payment statuses will appear here." />
      ) : (
        <div className="bg-[#18181B] border border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#C6A463] uppercase tracking-wider">
              <tr>
                <th className="p-4">Booking</th>
                <th className="p-4">Guest</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Method</th>
                <th className="p-4">Status</th>
                <th className="p-4">Date</th>
                <th className="p-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="p-4 font-medium text-[#F8F6F2]">{p.bookingReference || '—'}</td>
                  <td className="p-4 text-[#D6D1C7]">{p.customerName || '—'}</td>
                  <td className="p-4 text-[#F8F6F2] font-medium">
                    {formatCurrency(p.amount, p.currency)}
                  </td>
                  <td className="p-4 uppercase text-[#D6D1C7]">{p.paymentMethod}</td>
                  <td className="p-4">
                    <StatusBadge status={p.paymentStatus} />
                  </td>
                  <td className="p-4 text-[#D6D1C7]/75">{formatDate(p.paymentDate)}</td>
                  <td className="p-4 text-right">
                    {p.bookingId && (
                      <button
                        type="button"
                        onClick={() => viewReceipt(p.bookingId)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/15 hover:border-[#C6A463] text-[#C6A463] cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Receipt
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {receipt && <InvoiceModal invoice={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}
