import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Compass, ShieldCheck, Sparkles } from 'lucide-react';
import HotelCard from '../components/HotelCard';
import LoadingSpinner from '../components/LoadingSpinner';
import SearchBar from '../components/SearchBar';
import {
  getPopularDestinations,
  getSearchFilters,
  searchHotels,
} from '../services/searchService';
import { extractErrorMessage } from '../utils/formatters';

export default function HomePage() {
  const [featuredHotels, setFeaturedHotels] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [filters, setFilters] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadHomeData = async () => {
      try {
        const [hotelsRes, destRes, filterRes] = await Promise.all([
          searchHotels({ sort: 'recommended', limit: 3 }),
          getPopularDestinations(),
          getSearchFilters(),
        ]);
        if (!active) return;
        setFeaturedHotels(hotelsRes?.items || []);
        setDestinations(destRes || []);
        setFilters(filterRes || null);
      } catch (err) {
        if (!active) return;
        setError(extractErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    loadHomeData();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative min-h-[78vh] flex items-center py-16 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-35"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1800&q=80')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F0F10]/80 via-[#0F0F10]/70 to-[#0F0F10]" />

        <div className="relative z-10 max-w-6xl w-full mx-auto">
          <div className="max-w-3xl mb-10">
            <p className="text-xs uppercase tracking-[0.35em] text-[#C6A463] mb-4">
              BLACKWOOD COLLECTION
            </p>
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-medium font-serif-display text-[#F8F6F2] leading-[1.08]">
              Luxury Stays.
              <br />
              <span className="text-[#C6A463] italic">Seamless Reservations.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#D6D1C7] mt-5 max-w-xl leading-relaxed">
              Discover architectural sanctuaries, heritage palaces, and private resorts—backed by
              real-time suite availability and instant reservation certainty.
            </p>
          </div>

          <SearchBar />
        </div>
      </section>

      {/* Featured Hotels */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Curated Portfolio</p>
            <h2 className="text-3xl sm:text-4xl font-medium font-serif-display text-[#F8F6F2] mt-1">
              Featured Sanctuaries
            </h2>
          </div>
          <Link
            to="/hotels"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#C6A463] hover:text-[#F8F6F2]"
          >
            View All Properties
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Curating Properties" />
        ) : error ? (
          <p className="text-sm text-[#D6D1C7]/70">{error}</p>
        ) : featuredHotels.length === 0 ? (
          <div className="bg-[#18181B] border border-white/10 rounded-2xl p-8 text-center text-sm text-[#D6D1C7]">
            No approved properties are currently published. Explore again soon or register as a
            hotel partner.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredHotels.map((hotel) => (
              <HotelCard key={hotel.id} hotel={hotel} />
            ))}
          </div>
        )}
      </section>

      {/* Popular Destinations */}
      {destinations.length > 0 && (
        <section className="bg-[#141416] border-y border-white/5 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-10">
              <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Global Presence</p>
              <h2 className="text-3xl sm:text-4xl font-medium font-serif-display text-[#F8F6F2] mt-1">
                Popular Destinations
              </h2>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {destinations.slice(0, 4).map((dest) => (
                <Link
                  key={`${dest.city}-${dest.country}`}
                  to={`/hotels?city=${encodeURIComponent(dest.city)}`}
                  className="group relative h-52 rounded-2xl overflow-hidden border border-white/10 hover:border-[#C6A463]/50"
                >
                  <img
                    src={
                      dest.sampleImage ||
                      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=800&q=80'
                    }
                    alt={dest.city}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0F0F10] via-[#0F0F10]/30 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4">
                    <p className="text-xl font-serif-display font-medium text-[#F8F6F2]">
                      {dest.city}
                    </p>
                    <p className="text-[11px] uppercase tracking-wider text-[#C6A463]">
                      {dest.hotelCount} {dest.hotelCount === 1 ? 'Property' : 'Properties'}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Categories & Amenities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Bespoke Stays</p>
            <h2 className="text-3xl sm:text-4xl font-medium font-serif-display text-[#F8F6F2] mt-1">
              Explore by Collection &amp; Signature Amenities
            </h2>
            <p className="text-sm text-[#D6D1C7]/80 mt-4 leading-relaxed">
              Whether seeking a cliffside heritage palace or a private wellness villa, filter
              across verified five-star amenities and curated hospitality categories.
            </p>
            <div className="flex flex-wrap gap-2.5 mt-6">
              {(filters?.categories || ['LUXURY', 'HERITAGE', 'RESORT', 'BOUTIQUE']).map((cat) => (
                <Link
                  key={cat}
                  to={`/hotels?category=${cat}`}
                  className="bg-[#18181B] border border-white/15 hover:border-[#C6A463] text-xs uppercase tracking-[0.18em] text-[#F8F6F2] px-4 py-2.5 rounded-xl transition-colors"
                >
                  {cat}
                </Link>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#18181B] border border-white/10 rounded-2xl p-6">
              <ShieldCheck className="w-6 h-6 text-[#C6A463] mb-3" />
              <h3 className="text-lg font-serif-display text-[#F8F6F2]">Zero Overbooking</h3>
              <p className="text-xs text-[#D6D1C7]/75 mt-2 leading-relaxed">
                ACID-transactional suite locking guarantees your reservation at confirmation.
              </p>
            </div>
            <div className="bg-[#18181B] border border-white/10 rounded-2xl p-6">
              <Sparkles className="w-6 h-6 text-[#C6A463] mb-3" />
              <h3 className="text-lg font-serif-display text-[#F8F6F2]">Verified Reviews</h3>
              <p className="text-xs text-[#D6D1C7]/75 mt-2 leading-relaxed">
                Every review is tied to a completed stay and moderated for authenticity.
              </p>
            </div>
            <div className="bg-[#18181B] border border-white/10 rounded-2xl p-6">
              <Award className="w-6 h-6 text-[#C6A463] mb-3" />
              <h3 className="text-lg font-serif-display text-[#F8F6F2]">Curated Standards</h3>
              <p className="text-xs text-[#D6D1C7]/75 mt-2 leading-relaxed">
                Every property passes platform inspection prior to public listing.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Guest Testimonials */}
      <section className="bg-[#141416] border-t border-white/5 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <Compass className="w-6 h-6 text-[#C6A463] mx-auto mb-3" />
            <h2 className="text-3xl font-serif-display text-[#F8F6F2]">
              The BLACKWOOD Experience
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                quote:
                  'Instant suite confirmation and seamless arrival in Udaipur. Every detail felt effortless.',
                guest: 'Ananya Sharma · Mumbai',
              },
              {
                quote:
                  'Transparent pricing with zero last-minute surprises. Our private villa exceeded every expectation.',
                guest: 'Julian Vance · London',
              },
              {
                quote:
                  'The real-time availability and verified guest ratings made planning our anniversary trip simple.',
                guest: 'Meera Kapoor · New Delhi',
              },
            ].map((item) => (
              <blockquote
                key={item.guest}
                className="bg-[#18181B] border border-white/10 rounded-2xl p-6 flex flex-col justify-between"
              >
                <p className="text-sm text-[#D6D1C7] italic leading-relaxed">“{item.quote}”</p>
                <footer className="text-xs uppercase tracking-wider text-[#C6A463] mt-4">
                  {item.guest}
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
