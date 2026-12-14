import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Calendar,
  Check,
  CheckCircle2,
  Maximize2,
  Users,
  XCircle,
} from 'lucide-react';
import ErrorBanner from '../components/ErrorBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import { checkRoomAvailability } from '../services/bookingService';
import { getRoomById } from '../services/roomService';
import {
  calculateNights,
  extractErrorMessage,
  formatCurrency,
  getDefaultDateRange,
} from '../utils/formatters';

export default function RoomDetailsPage() {
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const defaults = getDefaultDateRange();
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || defaults.checkIn);
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || defaults.checkOut);
  const [guests, setGuests] = useState(Number(searchParams.get('guests') || 2));

  const [checking, setChecking] = useState(false);
  const [availabilityState, setAvailabilityState] = useState(null);

  const loadRoom = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await getRoomById(roomId);
      setRoom(data);
    } catch (err) {
      setLoadError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  if (loading) {
    return (
      <div className="py-24">
        <LoadingSpinner label="Loading Room Details" />
      </div>
    );
  }

  if (loadError || !room) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-5">
        <ErrorBanner message={loadError || 'The requested room could not be found.'} onRetry={loadRoom} />
        <Link
          to="/rooms"
          className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-6 py-3 rounded-xl transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Rooms
        </Link>
      </div>
    );
  }

  const galleryImages =
    room.images && room.images.length > 0
      ? room.images.map((img) => img.url || img)
      : ['https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80'];
  const safeImageIndex = activeImageIndex < galleryImages.length ? activeImageIndex : 0;
  const nights = calculateNights(checkIn, checkOut);
  const capacity = room.capacity ?? room.maxOccupancy ?? 2;
  const categoryLabel =
    room.categoryLabel || (room.category === 'PREMIUM' || room.type === 'PREMIUM' ? 'Premium Room' : 'Deluxe Room');

  const handleCheckAvailability = async (e) => {
    e.preventDefault();
    if (!checkIn || !checkOut || nights <= 0) {
      setAvailabilityState({
        ok: false,
        message: 'Check-out date must be after check-in date.',
      });
      return;
    }
    if (guests > capacity) {
      setAvailabilityState({
        ok: false,
        message: `This ${categoryLabel} accommodates up to ${capacity} guests.`,
      });
      return;
    }

    setChecking(true);
    setAvailabilityState(null);
    try {
      const avail = await checkRoomAvailability({
        roomId: room.id,
        checkInDate: checkIn,
        checkOutDate: checkOut,
      });
      if (!avail.available) {
        setAvailabilityState({
          ok: false,
          message: 'This room is already reserved for the selected dates. Please try different dates.',
        });
      } else {
        setAvailabilityState({
          ok: true,
          nights: avail.nights,
          subtotal: avail.subtotal,
          taxAmount: avail.taxAmount,
          totalAmount: avail.totalAmount,
          message: `${room.title} is available for ${avail.nights} night${avail.nights > 1 ? 's' : ''}.`,
        });
      }
    } catch (err) {
      setAvailabilityState({
        ok: false,
        message: extractErrorMessage(err),
      });
    } finally {
      setChecking(false);
    }
  };

  const handleReserve = () => {
    const params = new URLSearchParams({
      checkIn,
      checkOut,
      guestsCount: String(guests),
    });
    navigate(`/book/${room.id}?${params.toString()}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Link
        to="/rooms"
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#D6D1C7] hover:text-[#C6A463] transition-colors mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to All Rooms
      </Link>

      {/* Room Image Gallery */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-9 rounded-2xl overflow-hidden border border-white/10 h-[340px] sm:h-[460px] relative">
          <img
            src={galleryImages[safeImageIndex]}
            alt={`${room.title} view ${safeImageIndex + 1}`}
            className="w-full h-full object-cover transition-opacity duration-300"
          />
          <span className="absolute top-4 left-4 bg-[#0F0F10]/85 backdrop-blur-sm border border-[#C6A463]/40 text-[#C6A463] text-[10px] uppercase tracking-[0.25em] px-3 py-1.5 rounded-full">
            {categoryLabel}
          </span>
        </div>

        {galleryImages.length > 1 && (
          <div className="lg:col-span-3 grid grid-cols-3 lg:grid-cols-1 gap-3">
            {galleryImages.map((imgUrl, index) => (
              <button
                key={imgUrl}
                type="button"
                onClick={() => setActiveImageIndex(index)}
                className={`rounded-xl overflow-hidden border transition-all h-24 lg:h-[144px] cursor-pointer ${
                  safeImageIndex === index
                    ? 'border-[#C6A463] ring-1 ring-[#C6A463]'
                    : 'border-white/10 opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={imgUrl}
                  alt={`${room.title} thumbnail ${index + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Room Information & Check Availability */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mt-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">
              Residence {room.roomNumber} &middot; {categoryLabel}
            </p>
            <h1 className="text-3xl sm:text-5xl font-serif-display text-[#F8F6F2] mt-2">
              {room.title}
            </h1>
            <p className="text-base text-[#D6D1C7]/85 mt-4 leading-relaxed">{room.description}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#18181B] border border-white/10 rounded-2xl p-4">
              <Users className="w-5 h-5 text-[#C6A463] mb-2" />
              <p className="text-xs uppercase tracking-wider text-[#D6D1C7]/65">Capacity</p>
              <p className="text-base font-medium text-[#F8F6F2] mt-1">Up to {capacity} Guests</p>
            </div>
            <div className="bg-[#18181B] border border-white/10 rounded-2xl p-4">
              <BedDouble className="w-5 h-5 text-[#C6A463] mb-2" />
              <p className="text-xs uppercase tracking-wider text-[#D6D1C7]/65">Bedding</p>
              <p className="text-base font-medium text-[#F8F6F2] mt-1">
                {room.bedConfiguration || '1 King Bed'}
              </p>
            </div>
            <div className="bg-[#18181B] border border-white/10 rounded-2xl p-4">
              <Maximize2 className="w-5 h-5 text-[#C6A463] mb-2" />
              <p className="text-xs uppercase tracking-wider text-[#D6D1C7]/65">Dimensions</p>
              <p className="text-base font-medium text-[#F8F6F2] mt-1">
                {room.sizeSqFt ? `${room.sizeSqFt} sq ft` : 'Spacious Layout'}
              </p>
            </div>
          </div>

          {room.amenities?.length > 0 && (
            <div>
              <h2 className="text-2xl font-serif-display text-[#F8F6F2] mb-4">
                Room Facilities &amp; Amenities
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {room.amenities.map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-3 bg-[#18181B] border border-white/10 rounded-xl px-4 py-3 text-sm text-[#D6D1C7]"
                  >
                    <Check className="w-4 h-4 text-[#C6A463] shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Availability Checker Card */}
        <aside className="lg:col-span-5 bg-[#18181B] border border-[#C6A463]/30 rounded-2xl p-6 sm:p-7 sticky top-28">
          <div className="flex items-baseline justify-between pb-5 border-b border-white/10">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463]">Nightly Rate</p>
              <p className="text-3xl font-serif-display text-[#F8F6F2] mt-1">
                {formatCurrency(room.pricePerNight, room.currency)}
                <span className="text-sm font-sans text-[#D6D1C7]/70"> / night</span>
              </p>
            </div>
            <span className="text-xs uppercase tracking-wider text-[#D6D1C7]/70">
              {categoryLabel}
            </span>
          </div>

          <form onSubmit={handleCheckAvailability} className="space-y-4 mt-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#C6A463]" />
                  Check-In
                </label>
                <input
                  type="date"
                  value={checkIn}
                  min={todayIso}
                  onChange={(e) => {
                    setCheckIn(e.target.value);
                    setAvailabilityState(null);
                  }}
                  required
                  className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2] outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#C6A463]" />
                  Check-Out
                </label>
                <input
                  type="date"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => {
                    setCheckOut(e.target.value);
                    setAvailabilityState(null);
                  }}
                  required
                  className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
                <Users className="w-3.5 h-3.5 text-[#C6A463]" />
                Guests (Max {capacity})
              </label>
              <select
                value={guests}
                onChange={(e) => {
                  setGuests(Number(e.target.value));
                  setAvailabilityState(null);
                }}
                className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2] outline-none"
              >
                {Array.from({ length: capacity }).map((_, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    {idx + 1} Guest{idx + 1 > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={checking}
              className="w-full border border-[#C6A463] text-[#C6A463] hover:bg-[#C6A463] hover:text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.22em] py-3.5 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              {checking ? 'Checking Availability...' : 'Check Availability'}
            </button>
          </form>

          {availabilityState && (
            <div
              className={`mt-5 rounded-xl p-4 border text-sm ${
                availabilityState.ok
                  ? 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200'
                  : 'bg-red-950/35 border-red-500/35 text-red-200'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {availabilityState.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p className="font-medium">{availabilityState.message}</p>
                  {availabilityState.ok && (
                    <div className="mt-2 space-y-1 text-xs text-[#D6D1C7]/85">
                      <p>
                        Subtotal: {formatCurrency(availabilityState.subtotal, room.currency)} · Taxes:{' '}
                        {formatCurrency(availabilityState.taxAmount, room.currency)}
                      </p>
                      <p className="text-sm text-[#C6A463] font-semibold">
                        Total: {formatCurrency(availabilityState.totalAmount, room.currency)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleReserve}
            className="w-full mt-4 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.22em] py-3.5 rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            Proceed to Booking
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </div>
  );
}
