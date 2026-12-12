import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import { useAuth } from '../hooks/useAuth';
import { extractErrorMessage } from '../utils/formatters';

export default function RegisterPage() {
  const { register: registerAccount } = useAuth();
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
      await registerAccount(values);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-[#18181B] border border-white/10 rounded-2xl p-8">
        <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463] mb-2">Membership</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mb-6">Join BLACKWOOD</h1>

        {error && (
          <div className="mb-5">
            <ErrorBanner message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              {...register('fullName', {
                required: 'Full name is required',
                minLength: { value: 2, message: 'At least 2 characters' },
              })}
              className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
            />
            {errors.fullName && (
              <p className="text-[11px] text-red-400 mt-1">{errors.fullName.message}</p>
            )}
          </div>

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

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Phone (optional)
            </label>
            <input
              type="text"
              placeholder="+91 9820011223"
              {...register('phone')}
              className="w-full bg-[#0F0F10] border border-white/15 focus:border-[#C6A463] rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2] outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#D6D1C7] mb-1.5">
              Password
            </label>
            <input
              type="password"
              {...register('password', {
                required: 'Password is required',
                minLength: { value: 8, message: 'Minimum 8 characters' },
                pattern: {
                  value: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
                  message: 'Include uppercase, lowercase, and a number',
                },
              })}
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
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-xs text-[#D6D1C7]/75 text-center mt-6">
          Already a member?{' '}
          <Link to="/login" className="text-[#C6A463] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
