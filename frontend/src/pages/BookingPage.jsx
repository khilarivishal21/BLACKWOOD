import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, CreditCard, Printer, ShieldCheck } from 'lucide-react';
import ErrorBanner from '../components/ErrorBanner';
import InvoiceModal from '../components/InvoiceModal';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import {
  checkRoomAvailability,
  createBooking,
  getBookingById,
} from '../services/bookingService';
import { getInvoiceByBookingId } from '../services/invoiceService';
import { createPaymentOrder, getMyPayments, verifyRazorpayPayment } from '../services/paymentService';
import { getRoomById } from '../services/roomService';
import { loadRazorpayCheckout } from '../utils/razorpay';
import {
  extractErrorMessage,
  formatCurrency,
  formatDate,
  getDefaultDateRange,
} from '../utils/formatters';

export default function BookingPage() {
  const { hotelId, roomId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const defaults = getDefaultDateRange();
  const existingBookingId = searchParams.get('bookingId');

  const [hotel, setHotel] = useState(null);
  const [room, setRoom] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [paymentSuccess, setPaymentSuccess] = useState('');
  const [createdBooking, setCreatedBooking] = useState(null);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [invoiceModal, setInvoiceModal] = useState(null);
  const paymentCompletedRef = useRef(false);
  const paymentAttemptRef = useRef(0);

  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      checkInDate: searchParams.get('checkIn') || defaults.checkIn,
      checkOutDate: searchParams.get('checkOut') || defaults.checkOut,
      guestsCount: Number(searchParams.get('guestsCount')) || 2,
      fullName: user?.fullName || '',
      email: user?.email || '',
      phone: user?.phone || '',
      specialRequests: '',
    },
  });

  const checkInDate = watch('checkInDate');
  const checkOutDate = watch('checkOutDate');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const promises = [
        getRoomById(roomId),
        checkRoomAvailability({ ...(hotelId ? { hotelId } : {}), roomId, checkInDate, checkOutDate }),
      ];
      if (existingBookingId) {
        promises.push(getBookingById(existingBookingId));
        promises.push(getMyPayments({ limit: 20 }));
      }
      const [roomRes, availRes, loadedBooking, myPaymentsRes] = await Promise.all(promises);
      setHotel({ name: 'BLACKWOOD Luxury Hotel' });
      setRoom(roomRes);
      setAvailability(availRes);
      if (loadedBooking) {
        setCreatedBooking(loadedBooking);
        const matchingPayment = (myPaymentsRes?.items || []).find(
          (p) => p.bookingId === loadedBooking.id && p.status === 'PAID'
        );
        if (matchingPayment) {
          setPaymentInfo(matchingPayment);
          setPaymentError('');
          setPaymentSuccess('Payment completed successfully.');
        }
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [hotelId, roomId, checkInDate, checkOutDate, existingBookingId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onSubmit = async (values) => {
    setSubmitting(true);
    setError('');
    try {
      const res = await createBooking(
        {
          ...(hotelId || room?.hotelId ? { hotelId: hotelId || room.hotelId } : {}),
          roomId,
          checkInDate: values.checkInDate,
          checkOutDate: values.checkOutDate,
          guestsCount: Number(values.guestsCount),
          guestDetails: {
            fullName: values.fullName,
            email: values.email,
            ...(values.phone ? { phone: values.phone } : {}),
          },
          ...(values.specialRequests ? { specialRequests: values.specialRequests } : {}),
        },
        idempotencyKey
      );
      setCreatedBooking(res.booking);
      setPaymentError('');
      setPaymentSuccess('');
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('bookingId', res.booking.id);
      setSearchParams(nextParams, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayWithRazorpay = async () => {
    if (!createdBooking) return;
    paymentCompletedRef.current = false;
    paymentAttemptRef.current += 1;
    setSubmitting(true);
    setError('');
    setPaymentError('');
    setPaymentSuccess('');
    try {
      const loaded = await loadRazorpayCheckout();
      if (!loaded || !window.Razorpay) {
        setPaymentError('Unable to load Razorpay Checkout script. Please check your connection.');
        setSubmitting(false);
        return;
      }

      const orderRes = await createPaymentOrder(
        { bookingId: createdBooking.id, method: 'card' },
        `pay-${createdBooking.id}-${paymentAttemptRef.current}`
      );

      if (!orderRes.keyId) {
        setPaymentError('Razorpay public key is not configured on the server.');
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderRes.keyId,
        amount: orderRes.order.amount,
        currency: orderRes.order.currency,
        name: 'BLACKWOOD Luxury Hotel',
        description: `${room?.title || 'Suite'} (${createdBooking.bookingReference})`,
        order_id: orderRes.order.id,
        prefill: {
          name: createdBooking.guestDetails?.fullName || user?.fullName || '',
          email: createdBooking.guestDetails?.email || user?.email || '',
          contact: createdBooking.guestDetails?.phone || user?.phone || '',
        },
        theme: { color: '#C6A463' },
        handler: async (response) => {
          paymentCompletedRef.current = true;
          setError('');
          setPaymentError('');
          try {
            const verified = await verifyRazorpayPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setPaymentError('');
            setError('');
            setPaymentInfo(verified.payment);
            setCreatedBooking((prev) => ({
              ...prev,
              status: 'CONFIRMED',
              paymentStatus: 'PAID',
            }));
            setPaymentSuccess('Payment completed successfully.');
          } catch (err) {
            paymentCompletedRef.current = false;
            setPaymentSuccess('');
            setPaymentError(extractErrorMessage(err));
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            if (!paymentCompletedRef.current) {
              setPaymentSuccess('');
              setPaymentError(
                'Payment was cancelled. Your room hold remains active — you may retry payment.'
              );
            }
            setSubmitting(false);
          },
        },
      });

      rzp.on('payment.failed', (resp) => {
        if (!paymentCompletedRef.current) {
          setPaymentSuccess('');
          setPaymentError(
            resp?.error?.description || 'Payment failed. Please try another payment method.'
          );
        }
        setSubmitting(false);
      });

      rzp.open();
    } catch (err) {
      setPaymentSuccess('');
      setPaymentError(extractErrorMessage(err));
      setSubmitting(false);
    }
  };

  const handleOpenInvoice = async () => {
    if (!createdBooking) return;
    try {
      const inv = await getInvoiceByBookingId(createdBooking.id);
      setInvoiceModal(inv);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  if (loading) return <LoadingSpinner fullScreen label="Preparing Reservation" />;

  if (createdBooking) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-[#18181B] border border-[#C6A463]/40 rounded-2xl p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-7 h-7 text-[#C6A463]" />
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463]">
                  Reservation {createdBooking.bookingReference}
                </p>
                <h1 className="text-3xl font-serif-display text-[#F8F6F2]">
                  {createdBooking.status === 'CONFIRMED'
                    ? 'Reservation Confirmed'
                    : 'Suite Held for 15 Minutes'}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={createdBooking.status} />
              <StatusBadge status={createdBooking.paymentStatus || 'PENDING'} />
            </div>
          </div>

          {createdBooking.status === 'CONFIRMED' && createdBooking.paymentStatus === 'PAID' ? (
            <div className="bg-emerald-950/35 border border-emerald-500/35 rounded-xl p-4 flex items-center gap-3 text-sm text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{paymentSuccess || 'Payment completed successfully.'}</span>
            </div>
          ) : (
            (paymentError || error) && <ErrorBanner message={paymentError || error} />
          )}

          <div className="bg-[#0F0F10] border border-white/10 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-[#D6D1C7]/60 block">Property</span>
              <span className="text-[#F8F6F2] font-medium mt-1 block">{hotel?.name}</span>
            </div>
            <div>
              <span className="text-[#D6D1C7]/60 block">Room</span>
              <span className="text-[#F8F6F2] font-medium mt-1 block">
                {room?.title || createdBooking.roomId}{' '}
                {room?.roomNumber ? `(Room ${room.roomNumber} · ${room.category || room.type})` : ''}
              </span>
            </div>
            <div>
              <span className="text-[#D6D1C7]/60 block">Customer</span>
              <span className="text-[#F8F6F2] mt-1 block">
                {createdBooking.guestDetails?.fullName || user?.fullName}
              </span>
              <span className="text-[#D6D1C7]/65 block">
                {createdBooking.guestDetails?.email || user?.email}
              </span>
            </div>
            <div>
              <span className="text-[#D6D1C7]/60 block">Check-In / Check-Out</span>
              <span className="text-[#F8F6F2] mt-1 block">
                {formatDate(createdBooking.checkInDate)} &rarr; {formatDate(createdBooking.checkOutDate)}
              </span>
            </div>
            <div>
              <span className="text-[#D6D1C7]/60 block">Taxes</span>
              <span className="text-[#F8F6F2] mt-1 block">
                {formatCurrency(createdBooking.taxAmount, createdBooking.currency)}
              </span>
            </div>
            <div>
              <span className="text-[#D6D1C7]/60 block">Total Amount</span>
              <span className="text-[#C6A463] font-semibold text-sm mt-1 block">
                {formatCurrency(createdBooking.totalAmount, createdBooking.currency)}
              </span>
            </div>
            {paymentInfo && (
              <div className="sm:col-span-2 pt-3 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-[#D6D1C7]/60 block">Transaction Reference</span>
                  <span className="text-[#F8F6F2] font-mono mt-1 block">
                    {paymentInfo.transactionId || paymentInfo.gatewayPaymentId}
                  </span>
                </div>
                <div>
                  <span className="text-[#D6D1C7]/60 block">Payment Status</span>
                  <span className="text-emerald-300 font-semibold mt-1 block">
                    {paymentInfo.status} ({paymentInfo.method})
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            {createdBooking.status === 'PENDING' && (
              <button
                type="button"
                disabled={submitting}
                onClick={handlePayWithRazorpay}
                className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-6 py-3 rounded-xl cursor-pointer disabled:opacity-50"
              >
                <CreditCard className="w-4 h-4" />
                {submitting ? 'Opening Razorpay...' : 'Pay Now (Razorpay Test Mode)'}
              </button>
            )}
            {createdBooking.status === 'CONFIRMED' && (
              <button
                type="button"
                onClick={handleOpenInvoice}
                className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-6 py-3 rounded-xl cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                View / Download Invoice
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="border border-white/20 hover:border-[#C6A463] text-[#F8F6F2] text-xs uppercase tracking-[0.2em] px-6 py-3 rounded-xl cursor-pointer"
            >
              View in My Stays
            </button>
          </div>
        </div>
        {invoiceModal && (
          <InvoiceModal invoice={invoiceModal} onClose={() => setInvoiceModal(null)} />
        )}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <Link to={`/hotels/${hotelId}`} className="text-xs uppercase tracking-wider text-[#C6A463]">
          ← Back to {hotel?.name || 'Property'}
        </Link>
        <h1 className="text-4xl font-serif-display text-[#F8F6F2] mt-2">Complete Your Stay</h1>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="lg:col-span-7 bg-[#18181B] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <h2 className="text-2xl font-serif-display text-[#F8F6F2]">Stay &amp; Guest Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1.5">
                Check-In
              </label>
              <input
                type="date"
                min={defaults.checkIn}
                {...register('checkInDate', { required: 'Check-in date is required' })}
                className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-[#F8F6F2]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1.5">
                Check-Out
              </label>
              <input
                type="date"
                min={checkInDate}
                {...register('checkOutDate', { required: 'Check-out date is required' })}
                className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-[#F8F6F2]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1.5">
                Guests
              </label>
              <input
                type="number"
                min="1"
                max={room?.maxOccupancy || 12}
                {...register('guestsCount', {
                  required: true,
                  min: { value: 1, message: 'At least 1 guest' },
                  max: {
                    value: room?.maxOccupancy || 12,
                    message: `Max occupancy is ${room?.maxOccupancy || 12}`,
                  },
                })}
                className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-[#F8F6F2]"
              />
              {errors.guestsCount && (
                <p className="text-[11px] text-red-400 mt-1">{errors.guestsCount.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1.5">
                Primary Guest Name
              </label>
              <input
                type="text"
                {...register('fullName', { required: 'Guest name is required' })}
                className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2]"
              />
              {errors.fullName && (
                <p className="text-[11px] text-red-400 mt-1">{errors.fullName.message}</p>
              )}
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1.5">
                Contact Email
              </label>
              <input
                type="email"
                {...register('email', { required: 'Email is required' })}
                className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1.5">
              Phone (optional)
            </label>
            <input
              type="text"
              placeholder="+91 98200 11223"
              {...register('phone')}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2]"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1.5">
              Special Requests (optional)
            </label>
            <textarea
              rows={3}
              placeholder="Airport transfer, late check-in, dietary preferences..."
              {...register('specialRequests')}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !availability?.available}
            className="w-full bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] py-3.5 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? 'Reserving Suite...'
              : availability?.available
                ? 'Reserve Suite (15-Min Hold)'
                : 'Unavailable for Selected Dates'}
          </button>
        </form>

        {/* Summary Card */}
        <aside className="lg:col-span-5 bg-[#18181B] border border-white/10 rounded-2xl p-6 h-fit space-y-5">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#C6A463]">Booking Summary</p>
            <h3 className="text-2xl font-serif-display text-[#F8F6F2] mt-1">{hotel?.name}</h3>
            <p className="text-xs text-[#D6D1C7]/75 mt-1">
              {room?.title} · {room?.bedConfiguration}
            </p>
          </div>

          {availability && (
            <div className="border-t border-white/10 pt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-[#D6D1C7]">
                <span>
                  {formatCurrency(availability.pricePerNight, availability.currency)} ×{' '}
                  {availability.nights} nights
                </span>
                <span>{formatCurrency(availability.subtotal, availability.currency)}</span>
              </div>
              <div className="flex justify-between text-[#D6D1C7]">
                <span>Hospitality Taxes (12%)</span>
                <span>{formatCurrency(availability.taxAmount, availability.currency)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#F8F6F2] border-t border-white/10 pt-3">
                <span>Total</span>
                <span className="text-[#C6A463]">
                  {formatCurrency(availability.totalAmount, availability.currency)}
                </span>
              </div>
            </div>
          )}

          <div className="bg-[#0F0F10] border border-white/10 rounded-xl p-4 space-y-2 text-xs text-[#D6D1C7]/80">
            <p className="inline-flex items-center gap-2 text-[#F8F6F2]">
              <Clock className="w-4 h-4 text-[#C6A463]" />
              15-Minute Guaranteed Hold
            </p>
            <p className="inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C6A463]" />
              Protected by MongoDB ACID double-booking prevention.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
