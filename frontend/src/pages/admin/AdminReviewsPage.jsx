import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import Toast from '../../components/Toast';
import {
  deleteAdminReview,
  getAdminReviews,
  moderateAdminReview,
} from '../../services/adminService';
import { extractErrorMessage, formatDate } from '../../utils/formatters';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getAdminReviews({
        limit: 25,
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setReviews(res.items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleConfirm = async (reason) => {
    if (!modal) return;
    try {
      if (modal.type === 'APPROVE') {
        await moderateAdminReview(modal.review.id, 'APPROVED');
        setToast({ message: 'Review approved and hotel rating updated.', type: 'success' });
      } else if (modal.type === 'REJECT') {
        await moderateAdminReview(modal.review.id, 'REJECTED', reason);
        setToast({ message: 'Review rejected.', type: 'success' });
      } else if (modal.type === 'DELETE') {
        await deleteAdminReview(modal.review.id);
        setToast({ message: 'Review removed.', type: 'success' });
      }
      setModal(null);
      await loadReviews();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
      setModal(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463]">Moderation</p>
          <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">Review Management</h1>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#18181B] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-[#F8F6F2] outline-none"
        >
          <option value="">All Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="APPROVED">APPROVED</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadReviews} />}

      {loading ? (
        <LoadingSpinner label="Loading Reviews" />
      ) : reviews.length === 0 ? (
        <EmptyState title="No Reviews Found" description="No reviews match the selected filter." />
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-[#18181B] border border-white/10 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-medium text-[#F8F6F2]">{rev.hotelName}</span>
                  <span className="text-[#C6A463] font-semibold">{rev.rating}.0 ★</span>
                  <StatusBadge status={rev.status} />
                  {rev.reportCount > 0 && (
                    <span className="bg-red-500/15 border border-red-500/30 text-red-300 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full">
                      {rev.reportCount} Reports
                    </span>
                  )}
                </div>
                {rev.title && <p className="text-sm font-medium text-[#F8F6F2]">{rev.title}</p>}
                <p className="text-xs text-[#D6D1C7]/85">{rev.comment}</p>
                <p className="text-[11px] text-[#D6D1C7]/50">
                  By {rev.authorName || 'Guest'} · {formatDate(rev.createdAt)}
                </p>
              </div>

              <div className="flex flex-wrap gap-3 text-xs shrink-0">
                {rev.status !== 'APPROVED' && (
                  <button
                    type="button"
                    onClick={() => setModal({ type: 'APPROVE', review: rev })}
                    className="text-emerald-300 hover:underline cursor-pointer"
                  >
                    Approve
                  </button>
                )}
                {rev.status !== 'REJECTED' && (
                  <button
                    type="button"
                    onClick={() => setModal({ type: 'REJECT', review: rev })}
                    className="text-amber-300 hover:underline cursor-pointer"
                  >
                    Reject
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModal({ type: 'DELETE', review: rev })}
                  className="text-red-300 hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(modal)}
        title={
          modal?.type === 'APPROVE'
            ? 'Approve Review'
            : modal?.type === 'REJECT'
              ? 'Reject Review'
              : 'Delete Review'
        }
        message="Confirm moderation action on this review?"
        requireReason={modal?.type === 'REJECT'}
        reasonLabel="Rejection Reason"
        onConfirm={handleConfirm}
        onCancel={() => setModal(null)}
      />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
