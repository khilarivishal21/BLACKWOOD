import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CheckCircle2, Clock, Mail, MapPin, Phone } from 'lucide-react';
import SectionHeader from '../components/SectionHeader';
import { HOTEL_INFO } from '../data/hotelData';

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();

  const onSubmit = () => {
    setSubmitted(true);
    reset();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <SectionHeader
        eyebrow="Concierge Desk"
        title="Contact BLACKWOOD"
        subtitle="Reach our front desk and private concierge team for stay inquiries, airport transfers, or tailored room preferences."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mt-12 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-[#18181B] border border-white/10 rounded-2xl p-6 space-y-5">
            <div className="flex items-start gap-4">
              <MapPin className="w-5 h-5 text-[#C6A463] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#C6A463]">Address</p>
                <p className="text-sm text-[#F8F6F2] mt-1">{HOTEL_INFO.address}</p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <Phone className="w-5 h-5 text-[#C6A463] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#C6A463]">Reservations</p>
                <p className="text-sm text-[#F8F6F2] mt-1">{HOTEL_INFO.phone}</p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <Mail className="w-5 h-5 text-[#C6A463] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#C6A463]">Email</p>
                <p className="text-sm text-[#F8F6F2] mt-1">{HOTEL_INFO.email}</p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <Clock className="w-5 h-5 text-[#C6A463] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#C6A463]">
                  Check-In &amp; Check-Out
                </p>
                <p className="text-sm text-[#F8F6F2] mt-1">
                  Check-In: {HOTEL_INFO.checkInTime} &middot; Check-Out: {HOTEL_INFO.checkOutTime}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#18181B] border border-white/10 rounded-2xl p-6 sm:p-8">
          <h2 className="text-2xl font-serif-display text-[#F8F6F2] mb-2">Send a Message</h2>
          <p className="text-xs text-[#D6D1C7]/75 mb-6">
            Our concierge responds to all guest inquiries within two hours.
          </p>

          {submitted && (
            <div className="mb-6 bg-emerald-950/35 border border-emerald-500/35 rounded-xl p-4 flex items-center gap-3 text-sm text-emerald-200">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Thank you. Your inquiry has been received by the BLACKWOOD concierge team.</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  {...register('name', { required: 'Name is required' })}
                  className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
                />
                {errors.name && (
                  <p className="text-[11px] text-red-400 mt-1">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  {...register('email', { required: 'Email is required' })}
                  className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
                />
                {errors.email && (
                  <p className="text-[11px] text-red-400 mt-1">{errors.email.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
                Subject
              </label>
              <input
                type="text"
                placeholder="Room Inquiry, Airport Transfer, or General Question"
                {...register('subject', { required: 'Subject is required' })}
                className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
              />
              {errors.subject && (
                <p className="text-[11px] text-red-400 mt-1">{errors.subject.message}</p>
              )}
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
                Message
              </label>
              <textarea
                rows={4}
                {...register('message', {
                  required: 'Message is required',
                  minLength: { value: 10, message: 'Please enter at least 10 characters' },
                })}
                className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none resize-none"
              />
              {errors.message && (
                <p className="text-[11px] text-red-400 mt-1">{errors.message.message}</p>
              )}
            </div>

            <button
              type="submit"
              className="bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-7 py-3.5 rounded-xl transition-colors cursor-pointer"
            >
              Send Inquiry
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
