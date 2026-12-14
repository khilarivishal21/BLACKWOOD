import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, PlusCircle } from 'lucide-react';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import Toast from '../../components/Toast';
import {
  createWalkInReservation,
  getReceptionCustomers,
} from '../../services/receptionService';
import { getRooms } from '../../services/roomService';
import { extractErrorMessage, formatCurrency, getDefaultDateRange } from '../../utils/formatters';

export default function ReceptionWalkInPage() {
  const navigate = useNavigate();
  const defaults = getDefaultDateRange();
  const [customers, setCustomers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [createdBooking, setCreatedBooking] = useState(null);

  const [form, setForm] = useState({
    customerId: '',
    roomId: '',
    checkInDate: defaults.checkIn,
    checkOutDate: defaults.checkOut,
    guestsCount: 2,
    specialRequests: '',
    recordOfflinePayment: true,
    paymentMethod: 'pay_at_hotel',
  });

  const loadFormData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [custRes, roomRes] = await Promise.all([
        getReceptionCustomers({ limit: 50 }),
        getRooms({ checkIn: form.checkInDate, checkOut: form.checkOutDate }),
      ]);
      setCustomers(custRes.items || []);
      setRooms(roomRes.items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [form.checkInDate, form.checkOutDate]);

  useEffect(() => {
    loadFormData();
  }, [loadFormData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const booking = await createWalkInReservation({
        ...form,
        guestsCount: Number(form.guestsCount),
      });
      setCreatedBooking(booking);
      setToast({ message: `Walk-in booking ${booking.bookingReference} created.`, type: 'success' });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading Walk-In Desk" />;

  return (
    <div className="max-w-3xl space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Front Desk</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">New Walk-in Booking</h1>
        <p className="text-xs text-[#D6D1C7]/75 mt-1">
          Create a reservation on behalf of a registered customer using transactional room locking.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      {createdBooking && (
        <div className="bg-emerald-950/35 border border-emerald-500/35 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <div className="text-sm">
              <p className="text-[#F8F6F2] font-medium">
                Reservation {createdBooking.bookingReference} Confirmed
              </p>
              <p className="text-xs text-[#D6D1C7]/80">
                Status: {createdBooking.status} · Payment: {createdBooking.paymentStatus}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/receptionist/reservations')}
            className="px-4 py-2 text-xs uppercase tracking-wider bg-[#C6A463] text-[#0F0F10] font-semibold rounded-xl cursor-pointer"
          >
            View Reservations
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-[#18181B] border border-white/10 rounded-2xl p-6 space-y-5"
      >
        <div>
          <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
            Select Customer
          </label>
          <select
            value={form.customerId}
            onChange={(e) => setForm((p) => ({ ...p, customerId: e.target.value }))}
            required
            className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
          >
            <option value="">Choose registered customer...</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.email})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Check-In Date
            </label>
            <input
              type="date"
              value={form.checkInDate}
              onChange={(e) => setForm((p) => ({ ...p, checkInDate: e.target.value }))}
              required
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Check-Out Date
            </label>
            <input
              type="date"
              value={form.checkOutDate}
              onChange={(e) => setForm((p) => ({ ...p, checkOutDate: e.target.value }))}
              required
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Guests
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={form.guestsCount}
              onChange={(e) => setForm((p) => ({ ...p, guestsCount: e.target.value }))}
              required
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
            Available Room (Deluxe / Premium)
          </label>
          <select
            value={form.roomId}
            onChange={(e) => setForm((p) => ({ ...p, roomId: e.target.value }))}
            required
            className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
          >
            <option value="">Choose available room...</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                Room {r.roomNumber} · {r.title} ({r.category}) —{' '}
                {formatCurrency(r.pricePerNight, r.currency)}/night · Max {r.capacity}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-[#0F0F10] border border-white/10 rounded-xl p-4">
          <label className="inline-flex items-center gap-2.5 text-xs text-[#F8F6F2] cursor-pointer">
            <input
              type="checkbox"
              checked={form.recordOfflinePayment}
              onChange={(e) =>
                setForm((p) => ({ ...p, recordOfflinePayment: e.target.checked }))
              }
              className="accent-[#C6A463]"
            />
            Record Authorized Offline Payment Now
          </label>
          {form.recordOfflinePayment && (
            <select
              value={form.paymentMethod}
              onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
              className="bg-[#18181B] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#F8F6F2]"
            >
              <option value="pay_at_hotel">Pay at Hotel (Cash/POS)</option>
              <option value="card">Desk Card Terminal</option>
              <option value="upi">Desk UPI</option>
            </select>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-6 py-3.5 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
        >
          <PlusCircle className="w-4 h-4" />
          {submitting ? 'Creating Reservation...' : 'Create Walk-in Booking'}
        </button>
      </form>
    </div>
  );
}
