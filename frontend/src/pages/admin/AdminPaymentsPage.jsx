import { useCallback, useEffect, useState } from 'react';
import ConfirmModal from '../../components/ConfirmModal';
import EmptyState from '../../components/EmptyState';
import ErrorBanner from '../../components/ErrorBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import Toast from '../../components/Toast';
import { getAdminPayments, initiateAdminRefund } from '../../services/adminService';
import { extractErrorMessage, formatCurrency, formatDate } from '../../utils/formatters';

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getAdminPayments({
        limit: 25,
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setPayments(res.items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleRefund = async (reason) => {
    if (!refundTarget) return;
    try {
      await initiateAdminRefund(refundTarget.id, { reason });
      setToast({ message: 'Refund processed successfully.', type: 'success' });
      setRefundTarget(null);
      await loadPayments();
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
      setRefundTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463]">Finance</p>
          <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">
            Payment &amp; Refund Monitoring
          </h1>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#18181B] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-[#F8F6F2] outline-none"
        >
          <option value="">All Statuses</option>
          <option value="PAID">PAID</option>
          <option value="PENDING">PENDING</option>
          <option value="FAILED">FAILED</option>
          <option value="REFUND_PENDING">REFUND_PENDING</option>
          <option value="PARTIALLY_REFUNDED">PARTIALLY_REFUNDED</option>
          <option value="REFUNDED">REFUNDED</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadPayments} />}

      {loading ? (
        <LoadingSpinner label="Loading Payments" />
      ) : payments.length === 0 ? (
        <EmptyState title="No Payments Found" description="No transactions match this filter." />
      ) : (
        <div className="bg-[#18181B] border border-white/10 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-[#C6A463] uppercase tracking-wider">
              <tr>
                <th className="p-4">Booking Ref</th>
                <th className="p-4">Guest</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Refunded</th>
                <th className="p-4">Status</th>
                <th className="p-4">Date</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {payments.map((p) => {
                const canRefund =
                  ['PAID', 'PARTIALLY_REFUNDED', 'REFUND_PENDING'].includes(
                    String(p.status).toUpperCase()
                  ) && p.gatewayPaymentId;

                return (
                  <tr key={p.id} className="hover:bg-white/[0.02]">
                    <td className="p-4 font-mono text-[#F8F6F2]">
                      {p.bookingReference || p.bookingId}
                    </td>
                    <td className="p-4 text-[#D6D1C7]">{p.userEmail || '—'}</td>
                    <td className="p-4 font-medium text-[#F8F6F2]">
                      {formatCurrency(p.amount, p.currency)}
                    </td>
                    <td className="p-4 text-[#D6D1C7]">
                      {formatCurrency(p.refundedAmount, p.currency)}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="p-4 text-[#D6D1C7]/70">{formatDate(p.createdAt)}</td>
                    <td className="p-4 text-right">
                      {canRefund ? (
                        <button
                          type="button"
                          onClick={() => setRefundTarget(p)}
                          className="text-[#C6A463] hover:underline cursor-pointer"
                        >
                          Issue Refund
                        </button>
                      ) : (
                        <span className="text-[#D6D1C7]/40">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={Boolean(refundTarget)}
        title="Initiate Full Remaining Refund"
        message={`Process remaining refund for ${refundTarget?.bookingReference || refundTarget?.id}?`}
        requireReason
        reasonLabel="Refund Reason"
        onConfirm={handleRefund}
        onCancel={() => setRefundTarget(null)}
      />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
