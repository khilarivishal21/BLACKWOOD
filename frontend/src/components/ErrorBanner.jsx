import { AlertCircle } from 'lucide-react';

export default function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="bg-red-950/50 border border-red-500/40 rounded-xl p-4 flex items-start justify-between gap-4 text-sm text-red-200">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
        <p>{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-xs uppercase tracking-wider text-red-200 underline hover:text-white shrink-0 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}
