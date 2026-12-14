import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Car,
  Dumbbell,
  MapPin,
  ShieldCheck,
  Waves,
  Wifi,
} from 'lucide-react';
import BookingSearchBar from '../components/BookingSearchBar';
import RoomShowcaseCard from '../components/RoomShowcaseCard';
import SectionHeader from '../components/SectionHeader';
import TestimonialCard from '../components/TestimonialCard';
import {
  HOTEL_FACILITIES,
  HOTEL_INFO,
  HOTEL_ROOMS,
  TESTIMONIALS,
} from '../data/hotelData';

const FACILITY_ICONS = {
  Bell,
  Waves,
  Car,
  Dumbbell,
  Wifi,
  ShieldCheck,
};

export default function HomePage() {
  const featuredRooms = HOTEL_ROOMS.filter((room) => room.featured);

  return (
    <div>
      {/* 1. Large Hotel Hero Section */}
      <section className="relative min-h-[78vh] flex items-center overflow-hidden border-b border-white/10">
        <img
          src={HOTEL_INFO.heroImage}
          alt="BLACKWOOD Luxury Hotel"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F0F10]/70 via-[#0F0F10]/55 to-[#0F0F10]" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.35em] text-[#C6A463] mb-4">
              <MapPin className="w-3.5 h-3.5" />
              {HOTEL_INFO.address}
            </p>
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-serif-display text-[#F8F6F2] leading-[1.05]">
              Quiet Grandeur by the Water.
            </h1>
            <p className="text-base sm:text-lg text-[#D6D1C7]/90 mt-5 leading-relaxed max-w-2xl">
              Welcome to <span className="text-[#F8F6F2] font-medium">BLACKWOOD</span> — a singular
              coastal sanctuary offering bespoke Deluxe and Premium residences with unhurried,
              attentive service.
            </p>

            <div className="flex flex-wrap items-center gap-4 mt-8">
              <Link
                to="/rooms"
                className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.22em] px-7 py-3.5 rounded-xl transition-colors"
              >
                Explore Rooms
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 border border-white/25 hover:border-[#C6A463] text-[#F8F6F2] text-xs uppercase tracking-[0.22em] px-7 py-3.5 rounded-xl transition-colors"
              >
                Our Story
              </Link>
            </div>
          </div>

          {/* 2. Booking Search Section */}
          <div className="mt-12">
            <BookingSearchBar />
          </div>
        </div>
      </section>

      {/* 3. Hotel Introduction */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl overflow-hidden border border-white/10">
              <img
                src={HOTEL_INFO.introImage}
                alt="BLACKWOOD Lobby & Sanctuary"
                loading="lazy"
                className="w-full h-[420px] object-cover"
              />
              <div className="absolute bottom-4 left-4 right-4 bg-[#0F0F10]/85 backdrop-blur-md border border-[#C6A463]/30 rounded-xl p-4 flex items-center justify-between text-xs">
                <div>
                  <p className="text-[#C6A463] uppercase tracking-[0.2em]">Check-In / Out</p>
                  <p className="text-[#F8F6F2] mt-1">
                    {HOTEL_INFO.checkInTime} &middot; {HOTEL_INFO.checkOutTime}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[#C6A463] uppercase tracking-[0.2em]">Room Categories</p>
                  <p className="text-[#F8F6F2] mt-1">Deluxe &amp; Premium</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <SectionHeader
              eyebrow="The Sanctuary"
              title="Crafted for Discerning Travelers."
              subtitle="Unlike sprawling chains, BLACKWOOD is a single, privately curated hotel where architecture, natural light, and calm hospitality converge."
            />
            <p className="text-sm text-[#D6D1C7]/80 leading-relaxed">
              Every residence is appointed with hand-finished walnut, limestone surfaces, and
              acoustic serenity. Whether you choose a serene Deluxe Room overlooking our courtyard or
              a sunlit Premium Room facing the sea, every stay is tailored around your schedule.
            </p>
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10">
              <div>
                <p className="text-3xl font-serif-display text-[#C6A463]">48</p>
                <p className="text-xs text-[#D6D1C7]/70 mt-1">Private Residences</p>
              </div>
              <div>
                <p className="text-3xl font-serif-display text-[#C6A463]">2</p>
                <p className="text-xs text-[#D6D1C7]/70 mt-1">Distinct Categories</p>
              </div>
              <div>
                <p className="text-3xl font-serif-display text-[#C6A463]">24/7</p>
                <p className="text-xs text-[#D6D1C7]/70 mt-1">Dedicated Concierge</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Featured Deluxe & Premium Room Cards */}
      <section className="bg-[#141416] border-y border-white/10 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="Accommodations"
            title="Deluxe & Premium Residences"
            subtitle="Two refined room tiers—each designed with timeless proportions, quiet luxury, and modern comfort."
            action={
              <Link
                to="/rooms"
                className="inline-flex items-center gap-2 border border-[#C6A463]/40 hover:bg-[#C6A463] hover:text-[#0F0F10] text-[#C6A463] text-xs uppercase tracking-[0.2em] px-5 py-3 rounded-xl transition-colors"
              >
                View All Rooms
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 mt-12">
            {featuredRooms.map((room) => (
              <RoomShowcaseCard key={room.id} room={room} />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Hotel Facilities & Amenities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <SectionHeader
          eyebrow="Hotel Facilities"
          title="Amenities & Guest Privileges"
          subtitle="Thoughtful services included across your stay at BLACKWOOD."
          align="center"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-12">
          {HOTEL_FACILITIES.map((facility) => {
            const Icon = FACILITY_ICONS[facility.icon] || ShieldCheck;
            return (
              <div
                key={facility.id}
                className="bg-[#18181B] border border-white/10 hover:border-[#C6A463]/40 rounded-2xl p-6 transition-all duration-300"
              >
                <div className="w-11 h-11 rounded-xl bg-[#C6A463]/10 border border-[#C6A463]/30 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-[#C6A463]" />
                </div>
                <h3 className="text-xl font-serif-display text-[#F8F6F2]">{facility.title}</h3>
                <p className="text-sm text-[#D6D1C7]/80 mt-2 leading-relaxed">
                  {facility.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Customer Testimonials */}
      <section className="bg-[#141416] border-t border-white/10 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow="Guest Reflections"
            title="Voices from Recent Stays"
            subtitle="Verified impressions from guests who experienced BLACKWOOD."
            align="center"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
            {TESTIMONIALS.map((testimonial) => (
              <TestimonialCard key={testimonial.id} testimonial={testimonial} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
