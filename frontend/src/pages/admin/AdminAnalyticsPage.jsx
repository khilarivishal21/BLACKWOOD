import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAdminOverview } from '../../services/adminService';
import { extractErrorMessage } from '../../utils/formatters';

export default function AdminAnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getAdminOverview()
      .then(setData)
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Generating Analytics" />;
  if (error) return <ErrorBanner message={error} />;

  const charts = data?.charts || {};

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463]">Intelligence</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">
          Analytics &amp; Performance Reports
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#18181B] border border-white/10 rounded-2xl p-6">
          <h2 className="text-xl font-serif-display text-[#F8F6F2] mb-4">
            User Registration Growth
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.userRegistrationGrowth || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272A" />
                <XAxis dataKey="month" stroke="#A1A1AA" fontSize={12} />
                <YAxis stroke="#A1A1AA" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181B', borderColor: '#3F3F46', color: '#F8F6F2' }}
                />
                <Line type="monotone" dataKey="users" stroke="#C6A463" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#18181B] border border-white/10 rounded-2xl p-6">
          <h2 className="text-xl font-serif-display text-[#F8F6F2] mb-4">
            Top Hotel Performance (Reviews)
          </h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.hotelPerformance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272A" />
                <XAxis dataKey="name" stroke="#A1A1AA" fontSize={11} />
                <YAxis stroke="#A1A1AA" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181B', borderColor: '#3F3F46', color: '#F8F6F2' }}
                />
                <Bar dataKey="totalReviews" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#18181B] border border-white/10 rounded-2xl p-6 lg:col-span-2">
          <h2 className="text-xl font-serif-display text-[#F8F6F2] mb-4">Payment Statistics</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.paymentStatistics || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272A" />
                <XAxis dataKey="status" stroke="#A1A1AA" fontSize={12} />
                <YAxis stroke="#A1A1AA" fontSize={12} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#18181B', borderColor: '#3F3F46', color: '#F8F6F2' }}
                />
                <Bar dataKey="count" fill="#C6A463" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
