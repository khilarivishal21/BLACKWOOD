import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Star } from 'lucide-react';
import { formatCurrency, getHotelImage } from '../utils/formatters';

export default function HotelCard({ hotel, searchQueryString = '' }) {
  const detailUrl = `/hotels/${hotel.id}${searchQueryString ? `?${searchQueryString}` : ''}`;

  return (
    <article className="group bg-[#18181B] border border-white/10 hover:border-[#C6A463]/50 rounded-2xl overflow-hidden transition-all duration-300 flex flex-col">
      <div className="relative h-56 overflow-hidden">
        <img
          src={getHotelImage(hotel.images)}
          alt={hotel.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F0F10]/85 via-transparent to-transparent" />
        <span className="absolute top-3.5 left-3.5 bg-[#0F0F10]/80 backdrop-blur-sm border border-[#C6A463]/40 text-[#C6A463] text-[10px] uppercase tracking-[0.2em] px-2.5 py-1 rounded-full">
          {hotel.category || 'LUXURY'}
        </span>
        <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1 text-[#F8F6F2]">
            <MapPin className="w-3.5 h-3.5 text-[#C6A463]" />
            {hotel.city || hotel.address?.city}, {hotel.country || hotel.address?.country}
          </span>
          <span className="inline-flex items-center gap-1 bg-[#0F0F10]/80 px-2 py-0.5 rounded-md text-[#C6A463]">
            <Star className="w-3.5 h-3.5 fill-[#C6A463]" />
            {hotel.averageRating > 0 ? hotel.averageRating.toFixed(1) : `${hotel.starRating}.0`}
          </span>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="text-xl font-medium font-serif-display text-[#F8F6F2] group-hover:text-[#C6A463] transition-colors">
            {hotel.name}
          </h3>
          <p className="text-xs text-[#D6D1C7]/75 mt-2 line-clamp-2 leading-relaxed">
            {hotel.description}
          </p>

          {hotel.amenities?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-4">
              {hotel.amenities.slice(0, 3).map((amenity) => (
                <span
                  key={amenity}
                  className="text-[10px] uppercase tracking-wider text-[#D6D1C7] bg-[#0F0F10] border border-white/10 px-2 py-0.5 rounded-md"
                >
                  {amenity}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#D6D1C7]/60 block">
              {hotel.minAvailablePrice ? 'From per night' : `${hotel.starRating}-Star Property`}
            </span>
            <span className="text-base font-semibold text-[#F8F6F2]">
              {hotel.minAvailablePrice
                ? formatCurrency(hotel.minAvailablePrice)
                : `${hotel.totalReviews || 0} Reviews`}
            </span>
          </div>

          <Link
            to={detailUrl}
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-[#C6A463] hover:text-[#F8F6F2] font-medium"
          >
            Explore
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
