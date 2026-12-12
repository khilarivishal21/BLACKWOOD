const STATUS_STYLES = {
  PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  CONFIRMED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  PAID: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  APPROVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  CHECKED_OUT: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  CANCELLED: 'bg-zinc-500/20 text-zinc-300 border-zinc-500/30',
  EXPIRED: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  FAILED: 'bg-red-500/15 text-red-300 border-red-500/30',
  REJECTED: 'bg-red-500/15 text-red-300 border-red-500/30',
  REFUNDED: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  PARTIALLY_REFUNDED: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  REFUND_PENDING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

export default function StatusBadge({ status }) {
  const key = String(status || '').toUpperCase();
  const style = STATUS_STYLES[key] || 'bg-white/10 text-[#F8F6F2] border-white/20';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium uppercase tracking-wider border ${style}`}
    >
      {key.replace(/_/g, ' ')}
    </span>
  );
}
