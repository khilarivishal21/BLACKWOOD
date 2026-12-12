import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import Toast from '../../components/Toast';
import {
  getAdminHotels,
  reviewHotelApproval,
  updateAdminHotelStatus,
} from '../../services/adminService';
import { extractErrorMessage } from '../../utils/formatters';

export default function AdminHotelsPage() {
  const [hotels, setHotels] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [approvalFilter, setApprovalFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null);

  const loadHotels = useCallback(async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const res = await getAdminHotels({
        page,
        limit: 15,
        ...(approvalFilter ? { approvalStatus: approvalFilter } : {}),
      });
      setHotels(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1 });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [approvalFilter]);

  useEffect(() => {
    loadHotels(1);
  }, [loadHotels]);

  const handleModalConfirm = async (reason) => {
    if (!modal) return;
    try {
      if (modal.type === 'APPROVE') {
        await reviewHotelApproval(modal.hotel.id, 'APPROVED');
        setToast({ message: `${modal.hotel.name} approved.`, type: 'success' });
      } else if (modal.type === 'REJECT') {
        await reviewHotelApproval(modal.hotel.id, 'REJECTED', reason);
        setToast({ message: `${modal.hotel.name} rejected.`, type: 'success' });
      } else if (modal.type === 'TOGGLE_ACTIVE') {
        await updateAdminHotelStatus(modal.hotel.id, !modal.hotel.isActive);
        setToast({
          message: `${modal.hotel.name} ${modal.hotel.isActive ? 'deactivated' : 'activated'}.`,
          type: 'success',
        });
      }
      setModal(null);
      await loadHotels(pagination.page);
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
      setModal(null);
    }
  };

  const filtered = hotels.filter(
    (h) =>
      !search.trim() ||
      h.name.toLowerCase().includes(search.toLowerCase()) ||
      h.address?.city?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463]">Portfolio</p>
          <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">Hotel Management</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or city..."
            className="bg-[#18181B] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-[#F8F6F2] outline-none"
          />
          <select
            value={approvalFilter}
            onChange={(e) => setApprovalFilter(e.target.value)}
            className="bg-[#18181B] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-[#F8F6F2] outline-none"
          >
            <option value="">All Approval Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => loadHotels(1)} />}

      {loading ? (
        <LoadingSpinner label="Loading Hotels" />
      ) : filtered.length === 0 ? (
        <EmptyState title="No Hotels Found" description="No properties match your current filter." />
      ) : (
        <div className="bg-[#18181B] border border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#C6A463] uppercase tracking-wider">
              <tr>
                <th className="p-4">Property</th>
                <th className="p-4">Location</th>
                <th className="p-4">Owner ID</th>
                <th className="p-4">Approval</th>
                <th className="p-4">Active</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((hotel) => (
                <tr key={hotel.id} className="hover:bg-white/[0.02]">
                  <td className="p-4 font-medium text-[#F8F6F2]">
                    {hotel.name}
                    <span className="block text-[11px] text-[#D6D1C7]/60">{hotel.category}</span>
                  </td>
                  <td className="p-4 text-[#D6D1C7]">
                    {hotel.address?.city}, {hotel.address?.country}
                  </td>
                  <td className="p-4 font-mono text-[11px] text-[#D6D1C7]/70">
                    {hotel.ownerId || '—'}
                  </td>
                  <td className="p-4">
                    <StatusBadge status={hotel.approvalStatus} />
                  </td>
                  <td className="p-4">
                    <StatusBadge status={hotel.isActive ? 'APPROVED' : 'INACTIVE'} />
                  </td>
                  <td className="p-4 text-right space-x-2">
                    {hotel.approvalStatus !== 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'APPROVE', hotel })}
                        className="text-emerald-300 hover:underline cursor-pointer"
                      >
                        Approve
                      </button>
                    )}
                    {hotel.approvalStatus !== 'REJECTED' && (
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'REJECT', hotel })}
                        className="text-amber-300 hover:underline cursor-pointer"
                      >
                        Reject
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setModal({ type: 'TOGGLE_ACTIVE', hotel })}
                      className="text-[#C6A463] hover:underline cursor-pointer"
                    >
                      {hotel.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(modal)}
        title={
          modal?.type === 'APPROVE'
            ? 'Approve Hotel'
            : modal?.type === 'REJECT'
              ? 'Reject Hotel'
              : 'Update Hotel Activation'
        }
        message={`Confirm action for ${modal?.hotel?.name}?`}
        requireReason={modal?.type === 'REJECT'}
        reasonLabel="Rejection Reason"
        onConfirm={handleModalConfirm}
        onCancel={() => setModal(null)}
      />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
