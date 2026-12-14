import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import Toast from '../../components/Toast';
import { useAuth } from '../../hooks/useAuth';
import {
  getPlatformSettings,
  updatePlatformSettings,
} from '../../services/adminService';
import { changePassword, updateProfile } from '../../services/userService';
import { extractErrorMessage } from '../../utils/formatters';

export default function AdminSettingsPage() {
  const { user, refreshProfile } = useAuth();
  const [toast, setToast] = useState(null);

  const profileForm = useForm({
    defaultValues: { fullName: user?.fullName || '', phone: user?.phone || '' },
  });
  const passwordForm = useForm();
  const platformForm = useForm({
    defaultValues: { taxRate: 0.12, pendingHoldMinutes: 15, maintenanceMode: false },
  });

  useEffect(() => {
    getPlatformSettings()
      .then((s) => platformForm.reset(s))
      .catch(() => {});
  }, [platformForm]);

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

  const onSavePlatform = async (values) => {
    try {
      await updatePlatformSettings({
        taxRate: Number(values.taxRate),
        pendingHoldMinutes: Number(values.pendingHoldMinutes),
        maintenanceMode: Boolean(values.maintenanceMode),
      });
      setToast({ message: 'Platform configuration saved.', type: 'success' });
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

        <form
          onSubmit={platformForm.handleSubmit(onSavePlatform)}
          className="bg-[#18181B] border border-white/10 rounded-2xl p-6 space-y-4 md:col-span-2"
        >
          <h2 className="text-2xl font-serif-display text-[#F8F6F2]">
            Platform Configuration
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1">
                Hospitality Tax Rate (0–0.5)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="0.5"
                {...platformForm.register('taxRate')}
                className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1">
                Pending Hold (Minutes)
              </label>
              <input
                type="number"
                min="5"
                max="60"
                {...platformForm.register('pendingHoldMinutes')}
                className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#F8F6F2]"
              />
            </div>
            <div className="flex items-center gap-3 pt-6">
              <input
                id="maintenanceMode"
                type="checkbox"
                {...platformForm.register('maintenanceMode')}
                className="w-4 h-4 accent-[#C6A463]"
              />
              <label htmlFor="maintenanceMode" className="text-xs text-[#D6D1C7]">
                Enable Maintenance Mode
              </label>
            </div>
          </div>
          <button
            type="submit"
            className="bg-[#C6A463] text-[#0F0F10] font-semibold text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl cursor-pointer"
          >
            Save Platform Settings
          </button>
        </form>
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
