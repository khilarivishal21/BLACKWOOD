import { useState } from 'react';
import { useForm } from 'react-hook-form';
import ErrorBanner from '../../components/ErrorBanner';
import Toast from '../../components/Toast';
import { useAuth } from '../../hooks/useAuth';
import { changePassword, updateProfile } from '../../services/userService';
import { extractErrorMessage } from '../../utils/formatters';

export default function ReceptionProfilePage() {
  const { user, refreshProfile } = useAuth();
  const [toast, setToast] = useState(null);
  const [error, setError] = useState('');

  const profileForm = useForm({
    defaultValues: {
      fullName: user?.fullName || '',
      phone: user?.phone || '',
    },
  });
  const passwordForm = useForm();

  const onUpdateProfile = async (values) => {
    setError('');
    try {
      await updateProfile(values);
      await refreshProfile();
      setToast({ message: 'Profile updated.', type: 'success' });
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const onChangePassword = async (values) => {
    setError('');
    try {
      await changePassword(values);
      passwordForm.reset();
      setToast({ message: 'Password updated successfully.', type: 'success' });
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div>
        <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Staff Account</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">My Profile</h1>
      </div>

      {error && <ErrorBanner message={error} />}

      <form
        onSubmit={profileForm.handleSubmit(onUpdateProfile)}
        className="bg-[#18181B] border border-white/10 rounded-2xl p-6 space-y-4"
      >
        <h2 className="text-xl font-serif-display text-[#F8F6F2]">Staff Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            {...profileForm.register('fullName', { required: true })}
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="text"
            placeholder="Phone"
            {...profileForm.register('phone')}
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
        </div>
        <button
          type="submit"
          className="bg-[#C6A463] text-[#0F0F10] font-semibold text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl cursor-pointer"
        >
          Save Profile
        </button>
      </form>

      <form
        onSubmit={passwordForm.handleSubmit(onChangePassword)}
        className="bg-[#18181B] border border-white/10 rounded-2xl p-6 space-y-4"
      >
        <h2 className="text-xl font-serif-display text-[#F8F6F2]">Change Password</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="password"
            placeholder="Current Password"
            {...passwordForm.register('currentPassword', { required: true })}
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
          <input
            type="password"
            placeholder="New Password"
            {...passwordForm.register('newPassword', { required: true, minLength: 8 })}
            className="bg-[#0F0F10] border border-white/15 rounded-xl px-4 py-2.5 text-sm text-[#F8F6F2]"
          />
        </div>
        <button
          type="submit"
          className="border border-[#C6A463]/40 text-[#C6A463] hover:bg-[#C6A463] hover:text-[#0F0F10] font-semibold text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl cursor-pointer transition-colors"
        >
          Update Password
        </button>
      </form>
    </div>
  );
}
