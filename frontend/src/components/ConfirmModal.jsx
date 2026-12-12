import { useState } from 'react';

export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  requireReason = false,
  reasonLabel = 'Reason',
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState('');

  if (!open) return null;

  const handleConfirm = () => {
    if (requireReason && !reason.trim()) return;
    onConfirm(reason.trim());
    setReason('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#18181B] border border-white/15 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
        <h3 className="text-xl font-serif-display text-[#F8F6F2]">{title}</h3>
        <p className="text-xs text-[#D6D1C7]/85 leading-relaxed">{message}</p>

        {requireReason && (
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1.5">
              {reasonLabel}
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter reason for audit trail..."
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#F8F6F2] outline-none"
            />
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setReason('');
              onCancel();
            }}
            className="border border-white/20 text-xs uppercase tracking-wider px-4 py-2 rounded-xl cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={requireReason && !reason.trim()}
            onClick={handleConfirm}
            className="bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-wider px-4 py-2 rounded-xl cursor-pointer disabled:opacity-40"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
