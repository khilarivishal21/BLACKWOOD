import { useCallback, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import Toast from '../../components/Toast';
import {
  createReceptionist,
  getAdminUsers,
  updateReceptionist,
} from '../../services/adminService';
import { extractErrorMessage, formatDate } from '../../utils/formatters';

export default function AdminReceptionistsPage() {
  const [receptionists, setReceptionists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });

  const loadReceptionists = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAdminUsers({ role: 'RECEPTIONIST', limit: 50 });
      setReceptionists(data.items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReceptionists();
  }, [loadReceptionists]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await createReceptionist(form);
      setToast({ message: 'Receptionist account created.', type: 'success' });
      setForm({ name: '', email: '', phone: '', password: '' });
      setShowCreate(false);
      await loadReceptionists();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
    }
  };

  const toggleStatus = async (rec) => {
    try {
      await updateReceptionist(rec.id, { isActive: !rec.isActive });
      setToast({
        message: `${rec.fullName} ${rec.isActive ? 'deactivated' : 'activated'}.`,
        type: 'success',
      });
      await loadReceptionists();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
    }
  };

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Staff Access</p>
          <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">
            Receptionist Accounts
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-2 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-5 py-3 rounded-xl cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Add Receptionist
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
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
            placeholder="Staff Email"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            required
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="text"
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="password"
            placeholder="Password (Min 8, Upper/Lower/Number)"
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
              Create Receptionist
            </button>
          </div>
        </form>
      )}

      {error && <ErrorBanner message={error} onRetry={loadReceptionists} />}

      {loading ? (
        <LoadingSpinner label="Loading Receptionists" />
      ) : receptionists.length === 0 ? (
        <EmptyState
          title="No receptionists yet"
          description="Create front-desk staff accounts from here."
        />
      ) : (
        <div className="bg-[#18181B] border border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#C6A463] uppercase tracking-wider">
              <tr>
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Phone</th>
                <th className="p-4">Status</th>
                <th className="p-4">Created</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {receptionists.map((r) => (
                <tr key={r.id}>
                  <td className="p-4 font-medium text-[#F8F6F2]">{r.fullName}</td>
                  <td className="p-4 text-[#D6D1C7]">{r.email}</td>
                  <td className="p-4 text-[#D6D1C7]">{r.phone || '—'}</td>
                  <td className="p-4">
                    <StatusBadge status={r.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </td>
                  <td className="p-4 text-[#D6D1C7]/70">{formatDate(r.createdAt)}</td>
                  <td className="p-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleStatus(r)}
                      className="px-3 py-1.5 rounded-lg border border-white/15 hover:border-[#C6A463] text-xs cursor-pointer"
                    >
                      {r.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
