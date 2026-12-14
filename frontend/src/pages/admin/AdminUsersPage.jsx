import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import Toast from '../../components/Toast';
import { getAdminUsers, updateAdminUserStatus } from '../../services/adminService';
import { extractErrorMessage, formatDate } from '../../utils/formatters';

export default function AdminUsersPage({ defaultRole = '', title = 'User Management' }) {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [roleFilter, setRoleFilter] = useState(defaultRole);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [targetUser, setTargetUser] = useState(null);

  const loadUsers = useCallback(async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const res = await getAdminUsers({
        page,
        limit: 15,
        ...(roleFilter ? { role: roleFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      setUsers(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    loadUsers(1);
  }, [loadUsers]);

  const handleToggle = async () => {
    if (!targetUser) return;
    try {
      await updateAdminUserStatus(targetUser.id, !targetUser.isActive);
      setToast({
        message: `${targetUser.email} ${targetUser.isActive ? 'deactivated' : 'activated'}.`,
        type: 'success',
      });
      setTargetUser(null);
      await loadUsers(pagination.page);
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
      setTargetUser(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463]">Directory</p>
          <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">{title}</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="bg-[#18181B] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-[#F8F6F2] outline-none"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="bg-[#18181B] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-[#F8F6F2] outline-none"
          >
            <option value="">All Roles</option>
            <option value="CUSTOMER">CUSTOMER</option>
            <option value="RECEPTIONIST">RECEPTIONIST</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => loadUsers(1)} />}

      {loading ? (
        <LoadingSpinner label="Loading Users" />
      ) : users.length === 0 ? (
        <EmptyState title="No Users Found" description="Try adjusting your role or search query." />
      ) : (
        <div className="bg-[#18181B] border border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#C6A463] uppercase tracking-wider">
              <tr>
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Role</th>
                <th className="p-4">Joined</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="p-4 font-medium text-[#F8F6F2]">{u.fullName}</td>
                  <td className="p-4 text-[#D6D1C7]">{u.email}</td>
                  <td className="p-4">
                    <StatusBadge status={u.role} />
                  </td>
                  <td className="p-4 text-[#D6D1C7]/70">{formatDate(u.createdAt)}</td>
                  <td className="p-4">
                    <StatusBadge status={u.isActive ? 'APPROVED' : 'INACTIVE'} />
                  </td>
                  <td className="p-4 text-right">
                    <button
                      type="button"
                      onClick={() => setTargetUser(u)}
                      className="text-[#C6A463] hover:underline cursor-pointer"
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(targetUser)}
        title="Update Account Status"
        message={`Are you sure you want to ${
          targetUser?.isActive ? 'deactivate' : 'activate'
        } ${targetUser?.email}?`}
        onConfirm={handleToggle}
        onCancel={() => setTargetUser(null)}
      />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
