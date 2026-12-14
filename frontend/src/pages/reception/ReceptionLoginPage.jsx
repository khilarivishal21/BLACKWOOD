import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { ConciergeBell } from 'lucide-react';
import ErrorBanner from '../../components/ErrorBanner';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../utils/formatters';

export default function ReceptionLoginPage() {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();

  const onSubmit = async (values) => {
    setSubmitting(true);
    setError('');
    try {
      const user = await login(values);
      if (!['RECEPTIONIST', 'ADMIN'].includes(user.role)) {
        await logout();
        setError('Access denied. Receptionist or Admin credentials required.');
        return;
      }
      navigate('/receptionist/dashboard', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F0F10] flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-[#18181B] border border-[#C6A463]/30 rounded-2xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#C6A463]/15 border border-[#C6A463]/40 flex items-center justify-center">
            <ConciergeBell className="w-5 h-5 text-[#C6A463]" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.3em] text-[#C6A463]">Front Desk</p>
            <h1 className="text-2xl font-serif-display text-[#F8F6F2]">
              BLACKWOOD Reception Sign In
            </h1>
          </div>
        </div>

        {error && (
          <div className="mb-5">
            <ErrorBanner message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Staff Email
            </label>
            <input
              type="email"
              {...register('email', { required: 'Email is required' })}
              className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
            />
            {errors.email && (
              <p className="text-[11px] text-red-400 mt-1">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Password
            </label>
            <input
              type="password"
              {...register('password', { required: 'Password is required' })}
              className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
            />
            {errors.password && (
              <p className="text-[11px] text-red-400 mt-1">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] py-3 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Authenticating...' : 'Sign In to Reception'}
          </button>
        </form>

        <p className="text-xs text-[#D6D1C7]/60 mt-6 text-center">
          <Link to="/" className="hover:text-[#C6A463]">
            &larr; Return to BLACKWOOD
          </Link>
        </p>
      </div>
    </div>
  );
}
