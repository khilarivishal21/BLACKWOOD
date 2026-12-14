import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BedDouble,
  CalendarCheck,
  DoorClosed,
  PlaneLanding,
  PlaneTakeoff,
  PlusCircle,
} from 'lucide-react';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getReceptionOverview } from '../../services/receptionService';
import { extractErrorMessage } from '../../utils/formatters';

export default function ReceptionDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getReceptionOverview();
      setOverview(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingSpinner label="Loading Front Desk Overview" />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;

  const cards = [
    {
      label: "Today's Arrivals",
      value: overview?.todaysArrivals ?? 0,
      icon: PlaneLanding,
      to: '/receptionist/arrivals',
    },
    {
      label: "Today's Departures",
      value: overview?.todaysDepartures ?? 0,
      icon: PlaneTakeoff,
      to: '/receptionist/departures',
    },
    {
      label: 'Available Rooms',
      value: overview?.availableRooms ?? 0,
      icon: BedDouble,
      to: '/receptionist/rooms',
    },
    {
      label: 'Occupied Rooms',
      value: overview?.occupiedRooms ?? 0,
      icon: DoorClosed,
      to: '/receptionist/rooms',
    },
    {
      label: 'Upcoming Reservations',
      value: overview?.upcomingReservations ?? 0,
      icon: CalendarCheck,
      to: '/receptionist/reservations',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Daily Operations</p>
          <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">
            Front Desk Dashboard
          </h1>
        </div>
        <Link
          to="/receptionist/walk-in"
          className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-5 py-3 rounded-xl transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          New Walk-in Booking
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {cards.map(({ label, value, icon: Icon, to }) => (
          <Link
            key={label}
            to={to}
            className="bg-[#18181B] border border-white/10 hover:border-[#C6A463]/40 rounded-2xl p-5 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider text-[#D6D1C7]/70">{label}</span>
              <Icon className="w-4 h-4 text-[#C6A463]" />
            </div>
            <p className="text-3xl font-serif-display text-[#F8F6F2] mt-3">{value}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
