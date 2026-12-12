import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import HotelCard from '../components/HotelCard';
import LoadingSpinner from '../components/LoadingSpinner';
import SearchBar from '../components/SearchBar';
import { getSearchFilters, searchHotels } from '../services/searchService';
import { extractErrorMessage } from '../utils/formatters';

export default function HotelsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [hotels, setHotels] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filterMeta, setFilterMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const queryObj = Object.fromEntries(searchParams.entries());

  const fetchResults = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await searchHotels(queryObj);
      setHotels(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    getSearchFilters()
      .then(setFilterMeta)
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value === '' || value === undefined || value === null) {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const handleBarSearch = (payload) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(payload).forEach(([k, v]) => {
      if (v === undefined || v === '') next.delete(k);
      else next.set(k, String(v));
    });
    next.set('page', '1');
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Collection</p>
        <h1 className="text-4xl font-serif-display text-[#F8F6F2] mt-1 mb-6">
          Discover Luxury Properties
        </h1>
        <SearchBar compact initialValues={queryObj} onSearch={handleBarSearch} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Filter Sidebar */}
        <aside className="lg:col-span-3 space-y-6 bg-[#18181B] border border-white/10 rounded-2xl p-5 h-fit">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#C6A463]">
              <SlidersHorizontal className="w-4 h-4" />
              Filters
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="text-[11px] text-[#D6D1C7]/70 hover:text-[#F8F6F2] underline cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              City
            </label>
            <select
              value={queryObj.city || ''}
              onChange={(e) => updateParam('city', e.target.value)}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#F8F6F2] outline-none"
            >
              <option value="">All Cities</option>
              {(filterMeta?.cities || []).map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Category
            </label>
            <select
              value={queryObj.category || ''}
              onChange={(e) => updateParam('category', e.target.value)}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#F8F6F2] outline-none"
            >
              <option value="">All Categories</option>
              {(filterMeta?.categories || ['LUXURY', 'HERITAGE', 'RESORT', 'BOUTIQUE']).map(
                (cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
                Min Price
              </label>
              <input
                type="number"
                min="0"
                value={queryObj.minPrice || ''}
                onChange={(e) => updateParam('minPrice', e.target.value)}
                placeholder="0"
                className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#F8F6F2] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
                Max Price
              </label>
              <input
                type="number"
                min="0"
                value={queryObj.maxPrice || ''}
                onChange={(e) => updateParam('maxPrice', e.target.value)}
                placeholder="Any"
                className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#F8F6F2] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Minimum Rating
            </label>
            <select
              value={queryObj.rating || ''}
              onChange={(e) => updateParam('rating', e.target.value)}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#F8F6F2] outline-none"
            >
              <option value="">Any Rating</option>
              <option value="4.5">4.5+ Exceptional</option>
              <option value="4">4.0+ Very Good</option>
              <option value="3">3.0+ Pleasant</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Amenities (comma-separated)
            </label>
            <input
              type="text"
              value={queryObj.amenities || ''}
              onChange={(e) => updateParam('amenities', e.target.value)}
              placeholder="Spa, Infinity Pool"
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#F8F6F2] outline-none"
            />
          </div>
        </aside>

        {/* Results */}
        <div className="lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <p className="text-xs text-[#D6D1C7]">
              Showing <span className="text-[#F8F6F2] font-medium">{hotels.length}</span> of{' '}
              <span className="text-[#F8F6F2] font-medium">{pagination.total}</span> properties
            </p>
            <select
              value={queryObj.sort || 'recommended'}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="bg-[#18181B] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-[#F8F6F2] outline-none cursor-pointer"
            >
              <option value="recommended">Recommended</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
              <option value="popular">Most Popular</option>
              <option value="newest">Newest</option>
            </select>
          </div>

          {error && <ErrorBanner message={error} onRetry={fetchResults} />}

          {loading ? (
            <LoadingSpinner label="Searching Properties" />
          ) : hotels.length === 0 ? (
            <EmptyState
              title="No Properties Match Your Criteria"
              description="Try adjusting your travel dates, price range, or destination filters."
              action={
                <button
                  type="button"
                  onClick={clearFilters}
                  className="bg-[#C6A463] text-[#0F0F10] font-semibold text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl cursor-pointer"
                >
                  Clear All Filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {hotels.map((hotel) => (
                  <HotelCard
                    key={hotel.id}
                    hotel={hotel}
                    searchQueryString={searchParams.toString()}
                  />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => updateParam('page', pagination.page - 1)}
                    className="px-4 py-2 rounded-xl border border-white/15 text-xs uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-[#D6D1C7]">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => updateParam('page', pagination.page + 1)}
                    className="px-4 py-2 rounded-xl border border-white/15 text-xs uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
