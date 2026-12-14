import { Link } from 'react-router-dom';
import { ArrowRight, BedDouble, Check, Maximize2, Users } from 'lucide-react';
import { formatCurrency } from '../utils/formatters';

export default function RoomShowcaseCard({ room, queryString = '' }) {
  const detailsPath = `/rooms/${room.id}${queryString ? `?${queryString}` : ''}`;
  const coverImage =
    room.images?.[0]?.url ||
    room.images?.[0] ||
    'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1000&q=80';
  const categoryLabel =
    room.categoryLabel || (room.category === 'PREMIUM' || room.type === 'PREMIUM' ? 'Premium Room' : 'Deluxe Room');
  const capacity = room.capacity ?? room.maxOccupancy ?? 2;

  return (
    <article className="group bg-[#18181B] border border-white/10 hover:border-[#C6A463]/50 rounded-2xl overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1">
      <div className="relative h-64 overflow-hidden">
        <img
          src={coverImage}
          alt={room.title}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F0F10]/85 via-transparent to-transparent" />
        <span className="absolute top-4 left-4 bg-[#0F0F10]/85 backdrop-blur-sm border border-[#C6A463]/40 text-[#C6A463] text-[10px] uppercase tracking-[0.25em] px-3 py-1 rounded-full">
          {categoryLabel}
        </span>
        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#D6D1C7]/75">
              Residence {room.roomNumber}
            </p>
            <h3 className="text-2xl font-serif-display text-[#F8F6F2]">{room.title}</h3>
          </div>
          <div className="text-right">
            <p className="text-xl font-semibold text-[#C6A463]">
              {formatCurrency(room.pricePerNight, room.currency)}
            </p>
            <p className="text-[11px] text-[#D6D1C7]/75">per night</p>
          </div>
        </div>
      </div>

      <div className="p-6 flex-1 flex flex-col justify-between">
        <div>
          <p className="text-sm text-[#D6D1C7]/85 leading-relaxed">
            {room.shortDescription || room.description}
          </p>

          <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-[#D6D1C7]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#C6A463]" />
              Up to {capacity} Guests
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BedDouble className="w-4 h-4 text-[#C6A463]" />
              {room.bedConfiguration || '1 King Bed'}
            </span>
            {room.sizeSqFt && (
              <span className="inline-flex items-center gap-1.5">
                <Maximize2 className="w-3.5 h-3.5 text-[#C6A463]" />
                {room.sizeSqFt} sq ft
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2 mt-4">
            {room.amenities.slice(0, 4).map((amenity) => (
              <span
                key={amenity}
                className="inline-flex items-center gap-1 text-[11px] text-[#D6D1C7] bg-[#0F0F10] border border-white/10 px-2.5 py-1 rounded-lg"
              >
                <Check className="w-3 h-3 text-[#C6A463]" />
                {amenity}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between">
          <span className="text-xs text-[#D6D1C7]/60">Complimentary Wi-Fi &amp; Concierge</span>
          <Link
            to={detailsPath}
            className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-5 py-2.5 rounded-xl transition-colors"
          >
            View Details
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
