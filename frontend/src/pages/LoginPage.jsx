import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import ErrorBanner from '../components/ErrorBanner';
import { useAuth } from '../hooks/useAuth';
import { extractErrorMessage } from '../utils/formatters';
import { getRoleHomePath } from '../utils/roleRedirect';

export default function LoginPage() {
  const { user, isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();

  if (isAuthenticated && user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  const onSubmit = async (values) => {
    setSubmitting(true);
    setError('');
    try {
      const loggedInUser = await login(values);
      const roleHome = getRoleHomePath(loggedInUser.role);
      const fromPath = location.state?.from?.pathname;
      const target =
        loggedInUser.role === 'CUSTOMER' &&
        fromPath &&
        !fromPath.startsWith('/admin') &&
        !fromPath.startsWith('/reception')
          ? `${fromPath}${location.state.from.search || ''}`
          : roleHome;
      navigate(target, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-[#18181B] border border-white/10 rounded-2xl p-8">
        <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463] mb-2">Welcome Back</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mb-6">Sign In to BLACKWOOD</h1>

        {error && (
          <div className="mb-5">
            <ErrorBanner message={error} />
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

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-[11px] uppercase tracking-wider text-[#D6D1C7]">
                Password
              </label>
              <Link to="/forgot-password" className="text-[11px] text-[#C6A463] hover:underline">
                Forgot password?
              </Link>
            </div>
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
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="text-xs text-[#D6D1C7]/75 text-center mt-6">
          New to BLACKWOOD?{' '}
          <Link to="/register" className="text-[#C6A463] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
