import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Search, Sparkles, Users } from 'lucide-react';
import { getDefaultDateRange } from '../utils/formatters';

export default function BookingSearchBar({ initialValues = {} }) {
  const navigate = useNavigate();
  const defaults = getDefaultDateRange();
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));

  const [checkIn, setCheckIn] = useState(initialValues.checkIn || defaults.checkIn);
  const [checkOut, setCheckOut] = useState(initialValues.checkOut || defaults.checkOut);
  const [guests, setGuests] = useState(initialValues.guests || '2');
  const [category, setCategory] = useState(initialValues.category || 'ALL');
  const [dateError, setDateError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (checkIn && checkOut && new Date(checkOut) <= new Date(checkIn)) {
      setDateError('Check-out date must be after check-in date.');
      return;
    }
    setDateError('');
    const params = new URLSearchParams({
      checkIn,
      checkOut,
      guests,
      category,
    });
    navigate(`/rooms?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#18181B]/95 backdrop-blur-md border border-[#C6A463]/30 rounded-2xl p-4 sm:p-6 shadow-2xl"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
        <div>
          <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#C6A463] mb-2">
            <Calendar className="w-3.5 h-3.5" />
            Check-In
          </label>
          <input
            type="date"
            value={checkIn}
            min={todayIso}
            onChange={(e) => setCheckIn(e.target.value)}
            required
            className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2] outline-none transition-colors"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#C6A463] mb-2">
            <Calendar className="w-3.5 h-3.5" />
            Check-Out
          </label>
          <input
            type="date"
            value={checkOut}
            min={checkIn}
            onChange={(e) => setCheckOut(e.target.value)}
            required
            className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2] outline-none transition-colors"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#C6A463] mb-2">
            <Users className="w-3.5 h-3.5" />
            Guests
          </label>
          <select
            value={guests}
            onChange={(e) => setGuests(e.target.value)}
            className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2] outline-none transition-colors"
          >
            <option value="1">1 Guest</option>
            <option value="2">2 Guests</option>
            <option value="3">3 Guests</option>
            <option value="4">4 Guests</option>
          </select>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#C6A463] mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2] outline-none transition-colors"
          >
            <option value="ALL">All Rooms</option>
            <option value="DELUXE">Deluxe Room</option>
            <option value="PREMIUM">Premium Room</option>
          </select>
        </div>

        <button
          type="submit"
          className="w-full bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] py-3 px-5 rounded-xl transition-all duration-200 inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Search className="w-4 h-4" />
          Check Rooms
        </button>
      </div>

      {dateError && <p className="text-xs text-red-400 mt-3">{dateError}</p>}
    </form>
  );
}
