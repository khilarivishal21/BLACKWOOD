import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BedDouble,
  Building2,
  CalendarCheck,
  Clock,
  DollarSign,
  Users,
  XCircle,
} from 'lucide-react';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAdminOverview } from '../../services/adminService';
import { extractErrorMessage, formatCurrency } from '../../utils/formatters';

const PIE_COLORS = ['#C6A463', '#10B981', '#EF4444', '#F59E0B', '#6366F1'];

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getAdminOverview();
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  if (loading) return <LoadingSpinner label="Loading Platform Overview" />;
  if (error) return <ErrorBanner message={error} onRetry={loadOverview} />;

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};

  const cards = [
    { label: 'Total Users', value: kpis.totalUsers ?? 0, icon: Users },
    { label: 'Total Hotels', value: kpis.totalHotels ?? 0, icon: Building2 },
    { label: 'Total Rooms', value: kpis.totalRooms ?? 0, icon: BedDouble },
    { label: 'Total Bookings', value: kpis.totalBookings ?? 0, icon: CalendarCheck },
    { label: 'Total Revenue', value: formatCurrency(kpis.totalRevenue ?? 0), icon: DollarSign },
    { label: 'Pending Approvals', value: kpis.pendingHotelApprovals ?? 0, icon: Clock },
    { label: 'Active Bookings', value: kpis.activeBookings ?? 0, icon: CalendarCheck },
    { label: 'Cancelled Bookings', value: kpis.cancelledBookings ?? 0, icon: XCircle },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463]">Overview</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">
          Platform Command Center
        </h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="bg-[#18181B] border border-white/10 rounded-2xl p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#D6D1C7]/70">{label}</p>
              <p className="text-2xl font-semibold text-[#F8F6F2] mt-1">{value}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#C6A463]/15 border border-[#C6A463]/30 flex items-center justify-center">
              <Icon className="w-5 h-5 text-[#C6A463]" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#18181B] border border-white/10 rounded-2xl p-6">
          <h2 className="text-xl font-serif-display text-[#F8F6F2] mb-4">Monthly Revenue</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthlyRevenue || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272A" />
                <XAxis dataKey="month" stroke="#A1A1AA" fontSize={12} />
                <YAxis stroke="#A1A1AA" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181B', borderColor: '#3F3F46', color: '#F8F6F2' }}
                />
                <Bar dataKey="revenue" fill="#C6A463" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#18181B] border border-white/10 rounded-2xl p-6">
          <h2 className="text-xl font-serif-display text-[#F8F6F2] mb-4">
            Booking Status Distribution
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.bookingStatusDistribution || []}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  label
                >
                  {(charts.bookingStatusDistribution || []).map((entry, idx) => (
                    <Cell key={entry.status} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181B', borderColor: '#3F3F46', color: '#F8F6F2' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
