import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center px-4 text-center">
      <p className="text-xs uppercase tracking-[0.35em] text-[#C6A463]">404</p>
      <h1 className="text-4xl sm:text-5xl font-serif-display text-[#F8F6F2] mt-2">
        Destination Not Found
      </h1>
      <p className="text-sm text-[#D6D1C7]/75 mt-3 max-w-md">
        The page you are looking for is unavailable or has moved.
      </p>
      <Link
        to="/"
        className="mt-6 bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] px-6 py-3 rounded-xl transition-colors"
      >
        Return Home
      </Link>
    </div>
  );
}
