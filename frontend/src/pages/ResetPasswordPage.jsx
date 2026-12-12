import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import { resetPassword } from '../services/authService';
import { extractErrorMessage } from '../utils/formatters';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: { token: searchParams.get('token') || '' },
  });

  const onSubmit = async (values) => {
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = await resetPassword(values);
      setSuccess(res.message);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-[#18181B] border border-white/10 rounded-2xl p-8">
        <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463] mb-2">Security</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mb-6">Reset Password</h1>

        {error && (
          <div className="mb-4">
            <ErrorBanner message={error} />
          </div>
        )}
        {success && (
          <div className="mb-4 bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-4 text-xs text-emerald-200">
            {success}{' '}
            <Link to="/login" className="underline text-white">
              Sign in now
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Reset Token
            </label>
            <input
              type="text"
              {...register('token', { required: 'Reset token is required' })}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
            />
            {errors.token && (
              <p className="text-[11px] text-red-400 mt-1">{errors.token.message}</p>
            )}
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              New Password
            </label>
            <input
              type="password"
              {...register('newPassword', {
                required: 'New password is required',
                minLength: { value: 8, message: 'Minimum 8 characters' },
              })}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
            />
            {errors.newPassword && (
              <p className="text-[11px] text-red-400 mt-1">{errors.newPassword.message}</p>
            )}
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#C6A463] hover:bg-[#9E7D41] text-[#0F0F10] font-semibold text-xs uppercase tracking-[0.2em] py-3 rounded-xl cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Updating...' : 'Reset Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
