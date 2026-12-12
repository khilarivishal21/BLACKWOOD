import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading...', fullScreen = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-[#D6D1C7] ${
        fullScreen ? 'min-h-[60vh]' : 'py-12'
      }`}
    >
      <Loader2 className="w-7 h-7 animate-spin text-[#C6A463]" />
      <p className="text-xs uppercase tracking-[0.25em]">{label}</p>
    </div>
  );
}
