import { useCallback, useEffect, useState } from 'react';
import { FileText, LogIn, LogOut, Search, ArrowLeftRight } from 'lucide-react';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import InvoiceModal from '../../components/InvoiceModal';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import Toast from '../../components/Toast';
import {
  assignRoomToReservation,
  checkInReservation,
  checkOutReservation,
  getOperationalRooms,
  getReceptionReservations,
  getReservationReceipt,
} from '../../services/receptionService';
import { extractErrorMessage, formatCurrency, formatDate } from '../../utils/formatters';

export default function ReceptionReservationsPage({
  scope = 'all',
  title = 'All Reservations',
  subtitle = 'Search reservations by Booking ID or Customer Name and manage check-in / check-out.',
}) {
  const [items, setItems] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [confirmAction, setConfirmAction] = useState(null);
  const [assignModal, setAssignModal] = useState(null);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [receipt, setReceipt] = useState(null);

  const loadReservations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [resData, roomList] = await Promise.all([
        getReceptionReservations({
          scope,
          ...(search ? { search } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
        getOperationalRooms(),
      ]);
      setItems(resData.items || []);
      setRooms(roomList || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [scope, search, statusFilter]);

  useEffect(() => {
    loadReservations();
  }, [loadReservations]);

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    try {
      if (confirmAction.type === 'checkin') {
        await checkInReservation(confirmAction.id);
        setToast({ message: 'Guest checked in. Room marked OCCUPIED.', type: 'success' });
      } else {
        await checkOutReservation(confirmAction.id);
        setToast({ message: 'Guest checked out. Room marked CLEANING.', type: 'success' });
      }
      setConfirmAction(null);
      await loadReservations();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
      setConfirmAction(null);
    }
  };

  const handleAssignRoom = async (e) => {
    e.preventDefault();
    if (!assignModal || !selectedRoomId) return;
    try {
      await assignRoomToReservation(assignModal.id, selectedRoomId);
      setToast({ message: 'Room assigned successfully.', type: 'success' });
      setAssignModal(null);
      await loadReservations();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
    }
  };

  const openReceipt = async (id) => {
    try {
      const data = await getReservationReceipt(id);
      setReceipt(data);
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Front Desk</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">{title}</h1>
        <p className="text-xs text-[#D6D1C7]/75 mt-1">{subtitle}</p>
      </div>

      {/* Search & Status Filter */}
      <div className="bg-[#18181B] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#C6A463] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Booking ID (BW-...) or Customer Name..."
            className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl pl-10 pr-4 py-2 text-sm text-[#F8F6F2] outline-none"
          />
        </div>
        {scope === 'all' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2 text-xs text-[#F8F6F2] outline-none"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="CHECKED_IN">CHECKED_IN</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={loadReservations} />}

      {loading ? (
        <LoadingSpinner label="Loading Reservations" />
      ) : items.length === 0 ? (
        <EmptyState
          title="No reservations found"
          description="No reservations match the selected front-desk filter."
        />
      ) : (
        <div className="bg-[#18181B] border border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#C6A463] uppercase tracking-wider">
              <tr>
                <th className="p-4">Booking ID</th>
                <th className="p-4">Guest</th>
                <th className="p-4">Room</th>
                <th className="p-4">Dates</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Booking</th>
                <th className="p-4">Payment</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {items.map((b) => (
                <tr key={b.id} className="hover:bg-white/[0.02]">
                  <td className="p-4 font-medium text-[#F8F6F2]">{b.bookingReference}</td>
                  <td className="p-4">
                    <p className="text-[#F8F6F2]">
                      {b.guestDetails?.fullName || b.customer?.name || 'Guest'}
                    </p>
                    <p className="text-[#D6D1C7]/60 text-[11px]">{b.customer?.email}</p>
                  </td>
                  <td className="p-4">
                    <p className="text-[#F8F6F2]">
                      {b.room?.roomNumber ? `Room ${b.room.roomNumber}` : '—'}
                    </p>
                    <p className="text-[11px] text-[#C6A463]">{b.room?.category}</p>
                  </td>
                  <td className="p-4 text-[#D6D1C7]">
                    {formatDate(b.checkInDate)} &rarr; {formatDate(b.checkOutDate)}
                  </td>
                  <td className="p-4 text-[#F8F6F2] font-medium">
                    {formatCurrency(b.totalAmount, b.currency)}
                  </td>
                  <td className="p-4">
                    <StatusBadge status={b.bookingStatus} />
                  </td>
                  <td className="p-4">
                    <StatusBadge status={b.paymentStatus} />
                  </td>
                  <td className="p-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      {['PENDING', 'CONFIRMED'].includes(b.bookingStatus) && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setAssignModal(b);
                              setSelectedRoomId(b.room?.id || '');
                            }}
                            title="Assign Room"
                            className="p-2 rounded-lg border border-white/15 hover:border-[#C6A463] text-[#D6D1C7] cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmAction({
                                type: 'checkin',
                                id: b.id,
                                ref: b.bookingReference,
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C6A463] text-[#0F0F10] font-semibold cursor-pointer"
                          >
                            <LogIn className="w-3 h-3" />
                            Check In
                          </button>
                        </>
                      )}
                      {b.bookingStatus === 'CHECKED_IN' && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              type: 'checkout',
                              id: b.id,
                              ref: b.bookingReference,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 font-semibold cursor-pointer"
                        >
                          <LogOut className="w-3 h-3" />
                          Check Out
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openReceipt(b.id)}
                        title="Generate Receipt"
                        className="p-2 rounded-lg border border-white/15 hover:border-[#C6A463] text-[#C6A463] cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'checkin' ? 'Confirm Check-In' : 'Confirm Check-Out'}
        message={
          confirmAction?.type === 'checkin'
            ? `Check in guest for ${confirmAction?.ref}? Room status will update to OCCUPIED.`
            : `Check out guest for ${confirmAction?.ref}? Room status will update to CLEANING.`
        }
        confirmLabel={confirmAction?.type === 'checkin' ? 'Check In' : 'Check Out'}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmAction(null)}
      />

      {assignModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleAssignRoom}
            className="bg-[#18181B] border border-white/15 rounded-2xl p-6 max-w-md w-full space-y-4"
          >
            <h3 className="text-xl font-serif-display text-[#F8F6F2]">
              Assign Room ({assignModal.bookingReference})
            </h3>
            <select
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
              required
            >
              <option value="">Select Room</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.roomNumber} · {r.category} ({r.status}, Max {r.capacity})
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAssignModal(null)}
                className="px-4 py-2 text-xs uppercase tracking-wider text-[#D6D1C7] border border-white/15 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs uppercase tracking-wider bg-[#C6A463] text-[#0F0F10] font-semibold rounded-xl cursor-pointer"
              >
                Assign Room
              </button>
            </div>
          </form>
        </div>
      )}

      {receipt && <InvoiceModal invoice={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}
