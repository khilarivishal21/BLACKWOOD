import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, Search, Users } from 'lucide-react';
import { getSearchSuggestions } from '../services/searchService';
import { getDefaultDateRange } from '../utils/formatters';

export default function SearchBar({ initialValues = {}, onSearch, compact = false }) {
  const navigate = useNavigate();
  const defaults = getDefaultDateRange();

  const [queryText, setQueryText] = useState(initialValues.city || initialValues.q || '');
  const [checkIn, setCheckIn] = useState(initialValues.checkIn || defaults.checkIn);
  const [checkOut, setCheckOut] = useState(initialValues.checkOut || defaults.checkOut);
  const [adults, setAdults] = useState(Number(initialValues.adults) || 2);
  const [children, setChildren] = useState(Number(initialValues.children) || 0);
  const [rooms, setRooms] = useState(Number(initialValues.rooms) || 1);
  const [suggestions, setSuggestions] = useState({ cities: [], hotels: [] });
  const [showSuggestions, setShowSuggestions] = useState(false);

  useEffect(() => {
    const trimmed = queryText.trim();
    if (trimmed.length < 2) {
      setSuggestions({ cities: [], hotels: [] });
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await getSearchSuggestions(trimmed);
        setSuggestions(res || { cities: [], hotels: [] });
      } catch {
        setSuggestions({ cities: [], hotels: [] });
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [queryText]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setShowSuggestions(false);

    const payload = {
      q: queryText.trim() || undefined,
      checkIn,
      checkOut,
      adults,
      children,
      rooms,
    };

    if (onSearch) {
      onSearch(payload);
      return;
    }

    const params = new URLSearchParams();
    Object.entries(payload).forEach(([k, v]) => {
      if (v !== undefined && v !== '') params.set(k, String(v));
    });
    navigate(`/hotels?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-[#18181B]/95 backdrop-blur-md border border-white/15 rounded-2xl shadow-2xl ${
        compact ? 'p-4' : 'p-5 md:p-6'
      }`}
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-4 relative">
          <label className="block text-[11px] uppercase tracking-[0.2em] text-[#C6A463] mb-1.5">
            Destination or Hotel
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-[#C6A463] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="City, region, or property..."
              className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl pl-10 pr-3 py-2.5 text-sm text-[#F8F6F2] placeholder-[#D6D1C7]/40 outline-none"
            />
          </div>

          {showSuggestions &&
            (suggestions.cities.length > 0 || suggestions.hotels.length > 0) && (
              <div className="absolute left-0 right-0 mt-2 bg-[#18181B] border border-white/15 rounded-xl shadow-2xl z-30 overflow-hidden">
                {suggestions.cities.map((c) => (
                  <button
                    key={`${c.city}-${c.country}`}
                    type="button"
                    onMouseDown={() => {
                      setQueryText(c.city);
                      setShowSuggestions(false);
                    }}
                    className="w-full text-left px-4 py-2.5 text-xs hover:bg-white/5 flex items-center justify-between cursor-pointer"
                  >
                    <span className="text-[#F8F6F2] font-medium">{c.city}</span>
                    <span className="text-[#D6D1C7]/60">{c.country}</span>
                  </button>
                ))}
                {suggestions.hotels.slice(0, 4).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onMouseDown={() => {
                      setQueryText(h.name);
                      setShowSuggestions(false);
                    }}
                    className="w-full text-left px-4 py-2.5 text-xs hover:bg-white/5 border-t border-white/5 cursor-pointer"
                  >
                    <span className="text-[#F8F6F2] block">{h.name}</span>
                    <span className="text-[#D6D1C7]/60 text-[11px]">
                      {h.city}, {h.country}
                    </span>
                  </button>
                ))}
              </div>
            )}
        </div>

        <div className="md:col-span-2">
          <label className="block text-[11px] uppercase tracking-[0.2em] text-[#C6A463] mb-1.5">
            Check-In
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-[#C6A463] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={checkIn}
              min={defaults.checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl pl-9 pr-2 py-2.5 text-xs text-[#F8F6F2] outline-none"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="block text-[11px] uppercase tracking-[0.2em] text-[#C6A463] mb-1.5">
            Check-Out
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-[#C6A463] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={checkOut}
              min={checkIn || defaults.checkIn}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl pl-9 pr-2 py-2.5 text-xs text-[#F8F6F2] outline-none"
            />
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="block text-[11px] uppercase tracking-[0.2em] text-[#C6A463] mb-1.5">
            Guests &amp; Rooms
          </label>
          <div className="flex items-center gap-1.5 bg-[#0F0F10] border border-white/15 rounded-xl px-2.5 py-2">
            <Users className="w-4 h-4 text-[#C6A463] shrink-0" />
            <select
              value={adults}
              onChange={(e) => setAdults(Number(e.target.value))}
              aria-label="Adults"
              className="bg-transparent text-xs text-[#F8F6F2] outline-none cursor-pointer"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n} className="bg-[#18181B]">
                  {n}A
                </option>
              ))}
            </select>
            <select
              value={children}
              onChange={(e) => setChildren(Number(e.target.value))}
              aria-label="Children"
              className="bg-transparent text-xs text-[#D6D1C7] outline-none cursor-pointer"
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n} className="bg-[#18181B]">
                  {n}C
                </option>
              ))}
            </select>
            <select
              value={rooms}
              onChange={(e) => setRooms(Number(e.target.value))}
              aria-label="Rooms"
              className="bg-transparent text-xs text-[#D6D1C7] outline-none cursor-pointer"
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n} className="bg-[#18181B]">
                  {n}R
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] py-3 px-4 rounded-xl transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            Search
          </button>
        </div>
      </div>
    </form>
  );
}
