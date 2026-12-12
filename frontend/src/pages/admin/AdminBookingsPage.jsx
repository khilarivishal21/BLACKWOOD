import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import Toast from '../../components/Toast';
import { adminOverrideBooking, getAdminBookings } from '../../services/adminService';
import { extractErrorMessage, formatCurrency, formatDate } from '../../utils/formatters';

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchRef, setSearchRef] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [overrideModal, setOverrideModal] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getAdminBookings({
        limit: 25,
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setBookings(res.items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleOverride = async (reason) => {
    if (!overrideModal) return;
    try {
      await adminOverrideBooking(overrideModal.booking.id, overrideModal.nextStatus, reason);
      setToast({
        message: `Booking ${overrideModal.booking.bookingReference} updated to ${overrideModal.nextStatus}.`,
        type: 'success',
      });
      setOverrideModal(null);
      await loadBookings();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
      setOverrideModal(null);
    }
  };

  const filtered = bookings.filter(
    (b) =>
      !searchRef.trim() ||
      b.bookingReference.toLowerCase().includes(searchRef.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463]">Reservations</p>
          <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">Booking Management</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            value={searchRef}
            onChange={(e) => setSearchRef(e.target.value)}
            placeholder="Search BW-reference..."
            className="bg-[#18181B] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-[#F8F6F2] outline-none"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#18181B] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-[#F8F6F2] outline-none"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="EXPIRED">EXPIRED</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadBookings} />}

      {loading ? (
        <LoadingSpinner label="Loading Bookings" />
      ) : filtered.length === 0 ? (
        <EmptyState title="No Bookings Found" description="No reservations match your filter." />
      ) : (
        <div className="bg-[#18181B] border border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#C6A463] uppercase tracking-wider">
              <tr>
                <th className="p-4">Reference</th>
                <th className="p-4">Stay Dates</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
                <th className="p-4">Audit Entries</th>
                <th className="p-4 text-right">Override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-white/[0.02]">
                  <td className="p-4 font-mono text-[#F8F6F2]">{b.bookingReference}</td>
                  <td className="p-4 text-[#D6D1C7]">
                    {formatDate(b.checkInDate)} → {formatDate(b.checkOutDate)}
                  </td>
                  <td className="p-4 font-medium text-[#F8F6F2]">
                    {formatCurrency(b.totalAmount, b.currency)}
                  </td>
                  <td className="p-4">
                    <StatusBadge status={b.status} />
                  </td>
                  <td className="p-4 text-[#D6D1C7]/70">{b.auditLogs?.length || 0}</td>
                  <td className="p-4 text-right space-x-2">
                    {b.status !== 'CONFIRMED' && (
                      <button
                        type="button"
                        onClick={() => setOverrideModal({ booking: b, nextStatus: 'CONFIRMED' })}
                        className="text-emerald-300 hover:underline cursor-pointer"
                      >
                        Confirm
                      </button>
                    )}
                    {b.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        onClick={() => setOverrideModal({ booking: b, nextStatus: 'CANCELLED' })}
                        className="text-red-300 hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(overrideModal)}
        title="Administrative Booking Override"
        message={`Override ${overrideModal?.booking?.bookingReference} to ${overrideModal?.nextStatus}?`}
        requireReason
        reasonLabel="Audit Reason"
        onConfirm={handleOverride}
        onCancel={() => setOverrideModal(null)}
      />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
