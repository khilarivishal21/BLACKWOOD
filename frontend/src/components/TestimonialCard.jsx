import { Quote, Star } from 'lucide-react';

export default function TestimonialCard({ testimonial }) {
  return (
    <div className="bg-[#18181B] border border-white/10 hover:border-[#C6A463]/35 rounded-2xl p-6 flex flex-col justify-between transition-colors duration-300">
      <div>
        <div className="flex items-center justify-between mb-4">
          <Quote className="w-6 h-6 text-[#C6A463]/60" />
          <div className="flex items-center gap-1">
            {Array.from({ length: testimonial.rating }).map((_, idx) => (
              <Star key={idx} className="w-3.5 h-3.5 fill-[#C6A463] text-[#C6A463]" />
            ))}
          </div>
        </div>
        <p className="text-sm text-[#D6D1C7]/90 leading-relaxed italic">
          &ldquo;{testimonial.quote}&rdquo;
        </p>
      </div>

      <div className="mt-6 pt-4 border-t border-white/10">
        <p className="text-sm font-medium text-[#F8F6F2]">{testimonial.guestName}</p>
        <p className="text-xs text-[#D6D1C7]/65 mt-0.5">
          {testimonial.origin} &middot; {testimonial.roomType}
        </p>
      </div>
    </div>
  );
}
