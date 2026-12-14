import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Calendar, CreditCard, FileText, Star, Trash2, User } from 'lucide-react';
import EmptyState from '../components/EmptyState';
import ErrorBanner from '../components/ErrorBanner';
import InvoiceModal from '../components/InvoiceModal';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import {
  cancelBooking,
  confirmBooking,
  getBookingHistory,
} from '../services/bookingService';
import { getInvoiceByBookingId } from '../services/invoiceService';
import { getMyPayments } from '../services/paymentService';
import { createReview, deleteReview, getMyReviews } from '../services/reviewService';
import { changePassword, updateProfile } from '../services/userService';
import {
  extractErrorMessage,
  formatCurrency,
  formatDate,
} from '../utils/formatters';

export default function DashboardPage() {
  const { user, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('bookings');
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [reviewTarget, setReviewTarget] = useState(null);
  const [invoiceModal, setInvoiceModal] = useState(null);

  const profileForm = useForm({
    defaultValues: {
      fullName: user?.fullName || '',
      phone: user?.phone || '',
    },
  });

  const passwordForm = useForm();
  const reviewForm = useForm({ defaultValues: { rating: 5, title: '', comment: '' } });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [bRes, pRes, rRes] = await Promise.all([
        getBookingHistory({ limit: 20 }),
        getMyPayments({ limit: 20 }),
        getMyReviews({ limit: 20 }),
      ]);
      setBookings(bRes.items || []);
      setPayments(pRes.items || []);
      setReviews(rRes.items || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleCancelBooking = async (bookingId) => {
    setError('');
    setActionMsg('');
    try {
      await cancelBooking(bookingId, 'Cancelled from guest dashboard');
      setActionMsg('Reservation cancelled.');
      await loadDashboard();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleViewInvoice = async (bookingId) => {
    setError('');
    try {
      const inv = await getInvoiceByBookingId(bookingId);
      setInvoiceModal(inv);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleConfirmBooking = async (bookingId) => {
    setError('');
    setActionMsg('');
    try {
      await confirmBooking(bookingId);
      setActionMsg('Reservation confirmed.');
      await loadDashboard();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleReviewSubmit = async (values) => {
    if (!reviewTarget) return;
    setError('');
    setActionMsg('');
    try {
      await createReview({
        bookingId: reviewTarget.id,
        rating: Number(values.rating),
        title: values.title,
        comment: values.comment,
      });
      setReviewTarget(null);
      reviewForm.reset({ rating: 5, title: '', comment: '' });
      setActionMsg('Review submitted and pending moderation.');
      await loadDashboard();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDeleteReview = async (id) => {
    setError('');
    try {
      await deleteReview(id);
      setActionMsg('Review deleted.');
      await loadDashboard();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleProfileSave = async (values) => {
    setError('');
    setActionMsg('');
    try {
      await updateProfile(values);
      await refreshProfile();
      setActionMsg('Profile updated.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handlePasswordSave = async (values) => {
    setError('');
    setActionMsg('');
    try {
      await changePassword(values);
      passwordForm.reset();
      setActionMsg('Password changed successfully.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const tabs = [
    { id: 'bookings', label: 'My Stays', icon: Calendar },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const reviewedBookingIds = new Set(reviews.map((r) => r.bookingId));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-[#C6A463]">Member Portal</p>
          <h1 className="text-4xl font-serif-display text-[#F8F6F2] mt-1">
            Welcome, {user?.fullName}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                activeTab === id
                  ? 'bg-[#C6A463] text-[#0F0F10] font-semibold'
                  : 'bg-[#18181B] text-[#D6D1C7] border border-white/10 hover:border-[#C6A463]/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} />
        </div>
      )}
      {actionMsg && (
        <div className="mb-6 bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-4 text-xs text-emerald-200">
          {actionMsg}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading Member Dashboard" />
      ) : (
        <>
          {/* Bookings Tab */}
          {activeTab === 'bookings' && (
            <div className="space-y-4">
              {bookings.length === 0 ? (
                <EmptyState
                  title="No Reservations Yet"
                  description="Explore our curated collection to reserve your next luxury sanctuary."
                />
              ) : (
                bookings.map((b) => {
                  const canCancel = b.status === 'PENDING' || b.status === 'CONFIRMED';
                  const canConfirm = b.status === 'PENDING';
                  const canReview =
                    (b.status === 'CHECKED_OUT' ||
                      (b.status === 'CONFIRMED' && new Date(b.checkOutDate) <= new Date())) &&
                    !reviewedBookingIds.has(b.id);

                  return (
                    <div
                      key={b.id}
                      className="bg-[#18181B] border border-white/10 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-[#C6A463]">
                            {b.bookingReference}
                          </span>
                          <StatusBadge status={b.status} />
                        </div>
                        <p className="text-sm text-[#F8F6F2] font-medium">
                          {formatDate(b.checkInDate)} → {formatDate(b.checkOutDate)} ({b.nights}{' '}
                          nights · {b.guestsCount} guests)
                        </p>
                        <p className="text-xs text-[#D6D1C7]/70">
                          Total: {formatCurrency(b.totalAmount, b.currency)}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleViewInvoice(b.id)}
                          className="inline-flex items-center gap-1.5 border border-white/15 hover:border-[#C6A463] text-[#C6A463] text-xs uppercase tracking-wider px-3.5 py-2 rounded-lg cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Invoice
                        </button>
                        {canConfirm && (
                          <button
                            type="button"
                            onClick={() => handleConfirmBooking(b.id)}
                            className="bg-[#C6A463] text-[#0F0F10] font-semibold text-xs uppercase tracking-wider px-4 py-2 rounded-lg cursor-pointer"
                          >
                            Confirm
                          </button>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => handleCancelBooking(b.id)}
                            className="border border-red-500/40 text-red-300 hover:bg-red-950/40 text-xs uppercase tracking-wider px-4 py-2 rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        {canReview && (
                          <button
                            type="button"
                            onClick={() => setReviewTarget(b)}
                            className="border border-[#C6A463]/50 text-[#C6A463] text-xs uppercase tracking-wider px-4 py-2 rounded-lg cursor-pointer"
                          >
                            Write Review
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {reviewTarget && (
                <form
                  onSubmit={reviewForm.handleSubmit(handleReviewSubmit)}
                  className="bg-[#18181B] border border-[#C6A463]/40 rounded-2xl p-6 space-y-4 mt-6"
                >
                  <h3 className="text-xl font-serif-display text-[#F8F6F2]">
                    Review Stay ({reviewTarget.bookingReference})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1">
                        Rating (1–5)
                      </label>
                      <select
                        {...reviewForm.register('rating')}
                        className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2 text-sm text-[#F8F6F2]"
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n} Stars
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1">
                        Title
                      </label>
                      <input
                        type="text"
                        {...reviewForm.register('title')}
                        placeholder="Memorable stay"
                        className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2 text-sm text-[#F8F6F2]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#C6A463] mb-1">
                      Review (min 10 characters)
                    </label>
                    <textarea
                      rows={3}
                      {...reviewForm.register('comment', { required: true, minLength: 10 })}
                      className="w-full bg-[#0F0F10] border border-white/15 rounded-xl px-3 py-2 text-sm text-[#F8F6F2]"
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="submit"
                      className="bg-[#C6A463] text-[#0F0F10] font-semibold text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl cursor-pointer"
                    >
                      Submit Review
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewTarget(null)}
                      className="border border-white/20 text-xs uppercase tracking-wider px-5 py-2.5 rounded-xl cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Payments Tab */}
          {activeTab === 'payments' && (
            <div className="space-y-4">
              {payments.length === 0 ? (
                <EmptyState
                  title="No Payments Recorded"
                  description="Your completed and pending payment transactions will appear here."
                />
              ) : (
                payments.map((p) => (
                  <div
                    key={p.id}
                    className="bg-[#18181B] border border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-[#F8F6F2]">
                          {formatCurrency(p.amount, p.currency)}
                        </span>
                        <StatusBadge status={p.status} />
                      </div>
                      <p className="text-xs text-[#D6D1C7]/70 mt-1">
                        Method: {p.method?.toUpperCase()} · {formatDate(p.createdAt)}
                      </p>
                    </div>
                    {p.gatewayOrderId && (
                      <span className="text-xs font-mono text-[#D6D1C7]/60">
                        {p.gatewayOrderId}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Reviews Tab */}
          {activeTab === 'reviews' && (
            <div className="space-y-4">
              {reviews.length === 0 ? (
                <EmptyState
                  title="No Reviews Submitted"
                  description="After completing a stay, you can share your experience from My Stays."
                />
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="bg-[#18181B] border border-white/10 rounded-2xl p-5 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-[#C6A463] font-semibold">
                          {rev.rating}.0 ★
                        </span>
                        <StatusBadge status={rev.status} />
                      </div>
                      {rev.title && <p className="text-sm font-medium text-[#F8F6F2]">{rev.title}</p>}
                      <p className="text-xs text-[#D6D1C7]/85">{rev.comment}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteReview(rev.id)}
                      className="text-red-400 hover:text-red-300 p-2 cursor-pointer"
                      aria-label="Delete Review"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <form
                onSubmit={profileForm.handleSubmit(handleProfileSave)}
                className="bg-[#18181B] border border-white/10 rounded-2xl p-6 space-y-4"
              >
                <h2 className="text-2xl font-serif-display text-[#F8F6F2]">Personal Details</h2>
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
                onSubmit={passwordForm.handleSubmit(handlePasswordSave)}
                className="bg-[#18181B] border border-white/10 rounded-2xl p-6 space-y-4"
              >
                <h2 className="text-2xl font-serif-display text-[#F8F6F2]">Change Password</h2>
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
          )}
        </>
      )}

      {invoiceModal && (
        <InvoiceModal invoice={invoiceModal} onClose={() => setInvoiceModal(null)} />
      )}
    </div>
  );
}
