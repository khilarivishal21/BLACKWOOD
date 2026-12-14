import { useCallback, useEffect, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import Toast from '../../components/Toast';
import {
  getReceptionCustomers,
  registerCustomerAtDesk,
} from '../../services/receptionService';
import { extractErrorMessage, formatDate } from '../../utils/formatters';

export default function ReceptionGuestsPage() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getReceptionCustomers({ ...(search ? { search } : {}) });
      setCustomers(data.items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      await registerCustomerAtDesk(form);
      setToast({ message: 'Customer registered successfully.', type: 'success' });
      setForm({ name: '', email: '', phone: '', password: '' });
      setShowCreate(false);
      await loadCustomers();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Front Desk</p>
          <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">Guest Management</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-5 py-3 rounded-xl cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Register Customer
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleRegister}
          className="bg-[#18181B] border border-[#C6A463]/35 rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <input
            type="text"
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            required
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="email"
            placeholder="Email Address"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            required
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="text"
            placeholder="Phone (+91 9820011223)"
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="password"
            placeholder="Temporary Password (Min 8, Upper/Lower/Num)"
            value={form.password}
            onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
            required
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <div className="sm:col-span-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-xs uppercase tracking-wider border border-white/15 rounded-xl text-[#D6D1C7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs uppercase tracking-wider bg-[#C6A463] text-[#0F0F10] font-semibold rounded-xl cursor-pointer"
            >
              Create Customer Account
            </button>
          </div>
        </form>
      )}

      <div className="relative">
        <Search className="w-4 h-4 text-[#C6A463] absolute left-3.5 top-3" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search guests by name, email, or phone..."
          className="w-full bg-[#18181B] border border-white/15 focus:border-[#C6A463] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
        />
      </div>

      {error && <ErrorBanner message={error} onRetry={loadCustomers} />}

      {loading ? (
        <LoadingSpinner label="Loading Customers" />
      ) : customers.length === 0 ? (
        <EmptyState title="No customers found" description="Register a customer for walk-in stays." />
      ) : (
        <div className="bg-[#18181B] border border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#C6A463] uppercase tracking-wider">
              <tr>
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Phone</th>
                <th className="p-4">Registered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-white/[0.02]">
                  <td className="p-4 font-medium text-[#F8F6F2]">{c.name}</td>
                  <td className="p-4 text-[#D6D1C7]">{c.email}</td>
                  <td className="p-4 text-[#D6D1C7]">{c.phone || '—'}</td>
                  <td className="p-4 text-[#D6D1C7]/70">{formatDate(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
