import { Link } from 'react-router-dom';
import { ArrowRight, Award, Compass, HeartHandshake } from 'lucide-react';
import SectionHeader from '../components/SectionHeader';
import { HOTEL_INFO } from '../data/hotelData';

const PILLARS = [
  {
    icon: Award,
    title: 'Architectural Restraint',
    description:
      'Designed around warm limestone, hand-rubbed walnut, and natural coastal light rather than fleeting trends.',
  },
  {
    icon: HeartHandshake,
    title: 'Unhurried Hospitality',
    description:
      'A dedicated 24-hour concierge and butler team focused exclusively on the 48 residences of BLACKWOOD.',
  },
  {
    icon: Compass,
    title: 'Singular Coastal Address',
    description:
      'Positioned directly on Marine Drive, offering serene oceanfront vistas minutes from Mumbai’s cultural quarter.',
  },
];

export default function AboutPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-20">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <SectionHeader
            eyebrow="Our Heritage"
            title="A Single House of Quiet Luxury."
            subtitle="Founded as an independent sanctuary on Marine Drive, BLACKWOOD was created for travelers who value privacy, craftsmanship, and personal attention."
          />
          <p className="text-sm text-[#D6D1C7]/85 leading-relaxed">
            Every detail inside BLACKWOOD—from acoustic double-glazed suites to bespoke Belgian
            linens—reflects our commitment to calm, restorative stays. With just two refined room
            categories, Deluxe and Premium, our team knows every residence intimately and tailors
            each arrival before you step through the doors.
          </p>
          <div className="pt-2">
            <Link
              to="/rooms"
              className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-6 py-3.5 rounded-xl transition-colors"
            >
              Explore Our Rooms
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl overflow-hidden border border-white/10">
            <img
              src={HOTEL_INFO.aboutImage}
              alt="BLACKWOOD Architectural Exterior"
              className="w-full h-[420px] object-cover"
            />
          </div>
        </div>
      </section>

      <section>
        <SectionHeader
          eyebrow="Philosophy"
          title="Three Pillars of BLACKWOOD"
          align="center"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
          {PILLARS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="bg-[#18181B] border border-white/10 hover:border-[#C6A463]/40 rounded-2xl p-7 transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-[#C6A463]/10 border border-[#C6A463]/30 flex items-center justify-center mb-5">
                <Icon className="w-5 h-5 text-[#C6A463]" />
              </div>
              <h3 className="text-2xl font-serif-display text-[#F8F6F2]">{title}</h3>
              <p className="text-sm text-[#D6D1C7]/80 mt-3 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
