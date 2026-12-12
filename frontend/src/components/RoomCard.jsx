import { BedDouble, Check, Users } from 'lucide-react';
import { formatCurrency, getRoomImage } from '../utils/formatters';

export default function RoomCard({ room, nights = 1, onSelect }) {
  return (
    <div className="bg-[#18181B] border border-white/10 hover:border-[#C6A463]/40 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 transition-colors">
      <div className="md:col-span-4 h-52 md:h-auto relative">
        <img
          src={getRoomImage(room.images)}
          alt={room.title}
          className="w-full h-full object-cover"
        />
        <span className="absolute top-3 left-3 bg-[#0F0F10]/85 border border-[#C6A463]/40 text-[#C6A463] text-[10px] uppercase tracking-[0.2em] px-2.5 py-1 rounded-full">
          {room.type}
        </span>
      </div>

      <div className="md:col-span-8 p-6 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="text-2xl font-medium font-serif-display text-[#F8F6F2]">
                {room.title}
              </h4>
              <p className="text-xs text-[#D6D1C7]/60 mt-0.5">Suite {room.roomNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-semibold text-[#C6A463]">
                {formatCurrency(room.pricePerNight, room.currency)}
                <span className="text-xs text-[#D6D1C7]/70 font-normal"> / night</span>
              </p>
              {nights > 1 && (
                <p className="text-[11px] text-[#D6D1C7]/60">
                  {formatCurrency(room.pricePerNight * nights, room.currency)} for {nights} nights
                </p>
              )}
            </div>
          </div>

          <p className="text-sm text-[#D6D1C7]/85 mt-3 leading-relaxed">{room.description}</p>

          <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-[#D6D1C7]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#C6A463]" />
              Up to {room.maxOccupancy} Guests
            </span>
            <span className="inline-flex items-center gap-1.5">
              <BedDouble className="w-4 h-4 text-[#C6A463]" />
              {room.bedConfiguration}
            </span>
          </div>

          {room.amenities?.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {room.amenities.slice(0, 5).map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 text-[11px] text-[#D6D1C7] bg-[#0F0F10] border border-white/10 px-2.5 py-1 rounded-lg"
                >
                  <Check className="w-3 h-3 text-[#C6A463]" />
                  {item}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={() => onSelect(room)}
            className="bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-6 py-3 rounded-xl transition-colors cursor-pointer"
          >
            Reserve Suite
          </button>
        </div>
      </div>
    </div>
  );
}
