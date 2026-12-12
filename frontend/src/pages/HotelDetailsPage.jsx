import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, MapPin, Star } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import RoomCard from '../components/RoomCard';
import { getHotelRatingSummary, getHotelReviews } from '../services/reviewService';
import { getSearchHotelDetails } from '../services/searchService';
import {
  calculateNights,
  extractErrorMessage,
  formatDate,
  getDefaultDateRange,
  getHotelImage,
} from '../utils/formatters';

export default function HotelDetailsPage() {
  const { hotelId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const defaults = getDefaultDateRange();

  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || defaults.checkIn);
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || defaults.checkOut);
  const [adults, setAdults] = useState(Number(searchParams.get('adults')) || 2);
  const [children, setChildren] = useState(Number(searchParams.get('children')) || 0);

  const [hotel, setHotel] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [ratingSummary, setRatingSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHotelData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [detailRes, revRes, sumRes] = await Promise.all([
        getSearchHotelDetails(hotelId, { checkIn, checkOut, adults, children, rooms: 1 }),
        getHotelReviews(hotelId, { sortBy: 'newest', limit: 6 }),
        getHotelRatingSummary(hotelId),
      ]);
      setHotel(detailRes.hotel);
      setAvailability(detailRes.availability);
      setReviews(revRes.items || []);
      setRatingSummary(sumRes);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [hotelId, checkIn, checkOut, adults, children]);

  useEffect(() => {
    fetchHotelData();
  }, [fetchHotelData]);

  const handleUpdateDates = (e) => {
    e.preventDefault();
    setSearchParams({
      checkIn,
      checkOut,
      adults: String(adults),
      children: String(children),
    });
  };

  const handleSelectRoom = (room) => {
    const params = new URLSearchParams({
      checkIn,
      checkOut,
      guestsCount: String(adults + children),
    });
    navigate(`/book/${hotelId}/${room.id}?${params.toString()}`);
  };

  if (loading) return <LoadingSpinner fullScreen label="Loading Sanctuary" />;
  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <ErrorBanner message={error} onRetry={fetchHotelData} />
      </div>
    );
  }
  if (!hotel) return null;

  const nights = calculateNights(checkIn, checkOut) || 1;
  const gallery = hotel.images?.length > 0 ? hotel.images : [getHotelImage([])];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.2em] text-[#C6A463] mb-2">
          <span>{hotel.category}</span>
          <span>·</span>
          <span>{hotel.starRating}-Star Property</span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl sm:text-5xl font-serif-display text-[#F8F6F2]">{hotel.name}</h1>
            <p className="inline-flex items-center gap-1.5 text-sm text-[#D6D1C7] mt-2">
              <MapPin className="w-4 h-4 text-[#C6A463]" />
              {hotel.address?.street}, {hotel.address?.city}, {hotel.address?.country}
            </p>
          </div>
          <div className="bg-[#18181B] border border-white/10 rounded-xl px-4 py-3 flex items-center gap-3">
            <Star className="w-5 h-5 text-[#C6A463] fill-[#C6A463]" />
            <div>
              <p className="text-lg font-semibold text-[#F8F6F2]">
                {ratingSummary?.averageRating > 0 ? ratingSummary.averageRating.toFixed(1) : 'New'}
              </p>
              <p className="text-[11px] text-[#D6D1C7]/70">
                {ratingSummary?.totalReviews || 0} Verified Reviews
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Gallery */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-10">
        <div className="md:col-span-8 h-80 md:h-[420px] rounded-2xl overflow-hidden border border-white/10">
          <img src={gallery[0]} alt={hotel.name} className="w-full h-full object-cover" />
        </div>
        <div className="md:col-span-4 grid grid-cols-2 md:grid-cols-1 gap-4">
          {(gallery.slice(1, 3).length > 0 ? gallery.slice(1, 3) : [gallery[0]]).map((img, i) => (
            <div
              key={`${img}-${i}`}
              className="h-40 md:h-[202px] rounded-2xl overflow-hidden border border-white/10"
            >
              <img src={img} alt={`${hotel.name} ${i + 2}`} className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      </div>

      {/* Overview & Policies */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-12">
        <div className="lg:col-span-8 space-y-6">
          <div>
            <h2 className="text-2xl font-serif-display text-[#F8F6F2] mb-3">About the Property</h2>
            <p className="text-sm text-[#D6D1C7] leading-relaxed">{hotel.description}</p>
          </div>

          {hotel.amenities?.length > 0 && (
            <div>
              <h3 className="text-lg font-serif-display text-[#F8F6F2] mb-3">Amenities</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {hotel.amenities.map((a) => (
                  <span
                    key={a}
                    className="inline-flex items-center gap-2 text-xs text-[#D6D1C7] bg-[#18181B] border border-white/10 px-3 py-2 rounded-xl"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#C6A463]" />
                    {a}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-[#18181B] border border-white/10 rounded-2xl p-6 h-fit space-y-4">
          <h3 className="text-lg font-serif-display text-[#F8F6F2]">House Policies</h3>
          <div className="space-y-3 text-xs text-[#D6D1C7]">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#C6A463]" />
                Check-In
              </span>
              <span className="text-[#F8F6F2]">{hotel.policies?.checkInTime || '15:00'}</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#C6A463]" />
                Check-Out
              </span>
              <span className="text-[#F8F6F2]">{hotel.policies?.checkOutTime || '11:00'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Cancellation Window</span>
              <span className="text-[#F8F6F2]">
                {hotel.policies?.cancellationHours ?? 24}h prior
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Real-Time Room Availability */}
      <section className="mb-14">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Live Inventory</p>
            <h2 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">
              Available Suites &amp; Rooms
            </h2>
          </div>

          <form
            onSubmit={handleUpdateDates}
            className="flex flex-wrap items-end gap-3 bg-[#18181B] border border-white/10 p-3 rounded-xl"
          >
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#C6A463] mb-1">
                Check-In
              </label>
              <input
                type="date"
                value={checkIn}
                min={defaults.checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="bg-[#0F0F10] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-[#F8F6F2]"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#C6A463] mb-1">
                Check-Out
              </label>
              <input
                type="date"
                value={checkOut}
                min={checkIn}
                onChange={(e) => setCheckOut(e.target.value)}
                className="bg-[#0F0F10] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-[#F8F6F2]"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider text-[#C6A463] mb-1">
                Adults
              </label>
              <input
                type="number"
                min="1"
                max="12"
                value={adults}
                onChange={(e) => setAdults(Number(e.target.value))}
                className="w-16 bg-[#0F0F10] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-[#F8F6F2]"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 bg-[#C6A463] text-[#0F0F10] font-semibold text-xs uppercase tracking-wider px-4 py-2 rounded-lg cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              Check Dates
            </button>
          </form>
        </div>

        {availability?.rooms?.length > 0 ? (
          <div className="space-y-5">
            {availability.rooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                nights={nights}
                onSelect={handleSelectRoom}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No Rooms Available for Selected Dates"
            description="All suites matching your guest count are reserved during this window. Try adjusting your check-in or check-out dates."
          />
        )}
      </section>

      {/* Guest Reviews */}
      <section className="border-t border-white/10 pt-12">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Guest Perspectives</p>
            <h2 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">
              Verified Reviews ({ratingSummary?.totalReviews || 0})
            </h2>
          </div>
        </div>

        {reviews.length === 0 ? (
          <p className="text-sm text-[#D6D1C7]/70">
            No approved reviews yet for this property.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-[#18181B] border border-white/10 rounded-2xl p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#F8F6F2]">
                    {rev.authorName || 'Verified Guest'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-[#C6A463]">
                    <Star className="w-3.5 h-3.5 fill-[#C6A463]" />
                    {rev.rating}.0
                  </span>
                </div>
                {rev.title && (
                  <p className="text-sm font-medium text-[#F8F6F2]">{rev.title}</p>
                )}
                <p className="text-xs text-[#D6D1C7]/85 leading-relaxed">{rev.comment}</p>
                <p className="text-[11px] text-[#D6D1C7]/50">{formatDate(rev.createdAt)}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
