import { useState } from 'react';
import { useForm } from 'react-hook-form';
import Toast from '../../components/Toast';
import { useAuth } from '../../hooks/useAuth';
import { changePassword, updateProfile } from '../../services/userService';
import { extractErrorMessage } from '../../utils/formatters';

export default function AdminSettingsPage() {
  const { user, refreshProfile } = useAuth();
  const [toast, setToast] = useState(null);

  const profileForm = useForm({
    defaultValues: { fullName: user?.fullName || '', phone: user?.phone || '' },
  });
  const passwordForm = useForm();

  const onSaveProfile = async (values) => {
    try {
      await updateProfile(values);
      await refreshProfile();
      setToast({ message: 'Admin profile updated.', type: 'success' });
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
    }
  };

  const onSavePassword = async (values) => {
    try {
      await changePassword(values);
      passwordForm.reset();
      setToast({ message: 'Password updated.', type: 'success' });
    } catch (err) {
      setToast({ message: extractErrorMessage(err), type: 'error' });
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#C6A463]">Configuration</p>
        <h1 className="text-3xl font-serif-display text-[#F8F6F2] mt-1">Admin Settings</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <form
          onSubmit={profileForm.handleSubmit(onSaveProfile)}
          className="bg-[#18181B] border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-2xl font-serif-display text-[#F8F6F2]">Administrator Profile</h2>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1">
              Full Name
            </label>
            <input
              type="text"
              {...profileForm.register('fullName', { required: true })}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1">
              Phone
            </label>
            <input
              type="text"
              {...profileForm.register('phone')}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2]"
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
          onSubmit={passwordForm.handleSubmit(onSavePassword)}
          className="bg-[#18181B] border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-2xl font-serif-display text-[#F8F6F2]">Security &amp; Password</h2>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1">
              Current Password
            </label>
            <input
              type="password"
              {...passwordForm.register('currentPassword', { required: true })}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2]"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1">
              New Password
            </label>
            <input
              type="password"
              {...passwordForm.register('newPassword', { required: true, minLength: 8 })}
              className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2]"
            />
          </div>
          <button
            type="submit"
            className="bg-[#C6A463] text-[#0F0F10] font-semibold text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl cursor-pointer"
          >
            Update Password
          </button>
        </form>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
