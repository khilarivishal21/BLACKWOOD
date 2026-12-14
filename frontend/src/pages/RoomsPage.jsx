import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, Users } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import RoomShowcaseCard from '../components/RoomShowcaseCard';
import SectionHeader from '../components/SectionHeader';
import { ROOM_CATEGORIES } from '../data/hotelData';
import { getRooms } from '../services/roomService';
import { calculateNights, extractErrorMessage, formatDate } from '../utils/formatters';

export default function RoomsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'ALL';
  const initialGuests = Number(searchParams.get('guests') || 1);
  const checkIn = searchParams.get('checkIn') || '';
  const checkOut = searchParams.get('checkOut') || '';

  const [selectedCategory, setSelectedCategory] = useState(
    ['ALL', 'DELUXE', 'PREMIUM'].includes(initialCategory) ? initialCategory : 'ALL'
  );
  const [minGuests, setMinGuests] = useState(
    Number.isFinite(initialGuests) && initialGuests >= 1 ? initialGuests : 1
  );
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        category: selectedCategory,
        guests: minGuests,
      };
      if (checkIn && checkOut) {
        params.checkIn = checkIn;
        params.checkOut = checkOut;
      }
      const data = await getRooms(params);
      setRooms(data.items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, minGuests, checkIn, checkOut]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const nights = calculateNights(checkIn, checkOut);
  const queryString = searchParams.toString();

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    const next = new URLSearchParams(searchParams);
    next.set('category', cat);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <SectionHeader
        eyebrow="BLACKWOOD Residences"
        title="Deluxe & Premium Rooms"
        subtitle="Select from our curated Deluxe and Premium rooms—checked in real time against confirmed reservations."
      />

      {/* Category & Guest Filter Bar */}
      <div className="mt-8 bg-[#18181B] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {ROOM_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => handleCategoryChange(cat.value)}
                className={`px-4 py-2 rounded-xl text-xs uppercase tracking-[0.2em] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C6A463] text-[#0F0F10] font-semibold'
                    : 'bg-[#0F0F10] text-[#D6D1C7] border border-white/10 hover:border-[#C6A463]/40'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#D6D1C7]">
          {checkIn && checkOut && nights > 0 && (
            <span className="inline-flex items-center gap-2 bg-[#0F0F10] border border-white/10 px-3.5 py-2 rounded-xl">
              <Calendar className="w-3.5 h-3.5 text-[#C6A463]" />
              {formatDate(checkIn)} — {formatDate(checkOut)} ({nights} night
              {nights > 1 ? 's' : ''})
            </span>
          )}

          <label className="inline-flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-[#C6A463]" />
            <span className="uppercase tracking-wider text-[11px]">Guests:</span>
            <select
              value={minGuests}
              onChange={(e) => setMinGuests(Number(e.target.value))}
              className="bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-3 py-1.5 text-xs text-[#F8F6F2] outline-none"
            >
              <option value={1}>1+ Guest</option>
              <option value={2}>2+ Guests</option>
              <option value={3}>3+ Guests</option>
              <option value={4}>4 Guests</option>
            </select>
          </label>
        </div>
      </div>

      {error && (
        <div className="mt-8">
          <ErrorBanner message={error} onRetry={fetchRooms} />
        </div>
      )}

      {loading ? (
        <div className="py-16">
          <LoadingSpinner label="Checking Room Availability" />
        </div>
      ) : rooms.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title="No rooms available for your selection"
            description="Try adjusting your check-in/out dates, category, or guest count."
            actionLabel="Reset Filters"
            onAction={() => {
              setSelectedCategory('ALL');
              setMinGuests(1);
              setSearchParams({}, { replace: true });
            }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-10">
          {rooms.map((room) => (
            <RoomShowcaseCard key={room.id} room={room} queryString={queryString} />
          ))}
        </div>
      )}
    </div>
  );
}
