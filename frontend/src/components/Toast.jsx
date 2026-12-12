import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  if (!toast?.message) return null;
  const isError = toast.type === 'error';

  return (
    <div
      className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 shadow-2xl flex items-center gap-3 text-xs ${
        isError
          ? 'bg-red-950/95 border-red-500/40 text-red-100'
          : 'bg-[#18181B]/95 border-[#C6A463]/50 text-[#F8F6F2]'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
      ) : (
        <CheckCircle2 className="w-4 h-4 text-[#C6A463] shrink-0" />
      )}
      <span className="flex-1">{toast.message}</span>
      <button type="button" onClick={onClose} className="opacity-70 hover:opacity-100 cursor-pointer">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
