import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import { forgotPassword } from '../services/authService';
import { extractErrorMessage } from '../utils/formatters';

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();

  const onSubmit = async ({ email }) => {
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      const res = await forgotPassword(email);
      setMessage(res.message);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-[#18181B] border border-white/10 rounded-2xl p-8">
        <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463] mb-2">Recovery</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mb-4">Forgot Password</h1>
        <p className="text-xs text-[#D6D1C7]/80 mb-6">
          Enter your registered email address to receive password reset instructions.
        </p>

        {error && (
          <div className="mb-4">
            <ErrorBanner message={error} />
          </div>
        )}
        {message && (
          <div className="mb-4 bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-4 text-xs text-emerald-200">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Email Address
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
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] py-3 rounded-xl cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>

        <div className="mt-6 flex justify-between text-xs text-[#D6D1C7]/75">
          <Link to="/login" className="text-[#C6A463] hover:underline">
            Back to Sign In
          </Link>
          <Link to="/reset-password" className="text-[#C6A463] hover:underline">
            Have a reset token?
          </Link>
        </div>
      </div>
    </div>
  );
}
