import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import LoadingSpinner from './components/LoadingSpinner';
import { AuthProvider } from './context/AuthContext';
import MainLayout from './layouts/MainLayout';
import HomePage from './pages/HomePage';
import ProtectedRoute from './routes/ProtectedRoute';

const RoomsPage = lazy(() => import('./pages/RoomsPage'));
const RoomDetailsPage = lazy(() => import('./pages/RoomDetailsPage'));
const BookingPage = lazy(() => import('./pages/BookingPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

const ReceptionLayout = lazy(() => import('./layouts/ReceptionLayout'));
const ReceptionLoginPage = lazy(() => import('./pages/reception/ReceptionLoginPage'));
const ReceptionDashboardPage = lazy(() => import('./pages/reception/ReceptionDashboardPage'));
const ReceptionReservationsPage = lazy(() => import('./pages/reception/ReceptionReservationsPage'));
const ReceptionWalkInPage = lazy(() => import('./pages/reception/ReceptionWalkInPage'));
const ReceptionGuestsPage = lazy(() => import('./pages/reception/ReceptionGuestsPage'));
const ReceptionRoomsPage = lazy(() => import('./pages/reception/ReceptionRoomsPage'));
const ReceptionPaymentsPage = lazy(() => import('./pages/reception/ReceptionPaymentsPage'));
const ReceptionProfilePage = lazy(() => import('./pages/reception/ReceptionProfilePage'));

const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage'));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage'));
const AdminRoomsPage = lazy(() => import('./pages/admin/AdminRoomsPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminReceptionistsPage = lazy(() => import('./pages/admin/AdminReceptionistsPage'));
const AdminBookingsPage = lazy(() => import('./pages/admin/AdminBookingsPage'));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage'));
const AdminAnalyticsPage = lazy(() => import('./pages/admin/AdminAnalyticsPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));
const AdminProfilePage = lazy(() => import('./pages/admin/AdminProfilePage'));

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<LoadingSpinner fullScreen label="Loading BLACKWOOD" />}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/rooms" element={<RoomsPage />} />
              <Route path="/rooms/:roomId" element={<RoomDetailsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route
                path="/book/:roomId"
                element={
                  <ProtectedRoute>
                    <BookingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/book/:hotelId/:roomId"
                element={
                  <ProtectedRoute>
                    <BookingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Receptionist Front-Desk Dashboard */}
            <Route path="/receptionist/login" element={<ReceptionLoginPage />} />
            <Route path="/reception/login" element={<ReceptionLoginPage />} />
            <Route path="/reception" element={<Navigate to="/receptionist/dashboard" replace />} />
            <Route
              path="/receptionist"
              element={
                <ProtectedRoute
                  allowedRoles={['RECEPTIONIST', 'ADMIN']}
                  redirectTo="/receptionist/login"
                >
                  <ReceptionLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/receptionist/dashboard" replace />} />
              <Route path="dashboard" element={<ReceptionDashboardPage />} />
              <Route path="reservations" element={<ReceptionReservationsPage scope="all" />} />
              <Route path="walk-in" element={<ReceptionWalkInPage />} />
              <Route
                path="arrivals"
                element={
                  <ReceptionReservationsPage
                    scope="arrivals"
                    title="Today's Arrivals"
                    subtitle="Guests scheduled to check in today."
                  />
                }
              />
              <Route
                path="departures"
                element={
                  <ReceptionReservationsPage
                    scope="departures"
                    title="Today's Departures"
                    subtitle="Guests scheduled to check out today."
                  />
                }
              />
              <Route path="guests" element={<ReceptionGuestsPage />} />
              <Route path="rooms" element={<ReceptionRoomsPage />} />
              <Route
                path="check-in-out"
                element={
                  <ReceptionReservationsPage
                    scope="all"
                    title="Check-in / Check-out Desk"
                    subtitle="Process guest arrivals, room assignments, and departures."
                  />
                }
              />
              <Route path="payments" element={<ReceptionPaymentsPage />} />
              <Route path="profile" element={<ReceptionProfilePage />} />
            </Route>

            {/* Admin Dashboard */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']} redirectTo="/admin/login">
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminOverviewPage />} />
              <Route path="rooms" element={<AdminRoomsPage />} />
              <Route path="bookings" element={<AdminBookingsPage />} />
              <Route
                path="customers"
                element={<AdminUsersPage defaultRole="CUSTOMER" title="Customer Accounts" />}
              />
              <Route path="receptionists" element={<AdminReceptionistsPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="payments" element={<AdminPaymentsPage />} />
              <Route path="analytics" element={<AdminAnalyticsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="profile" element={<AdminProfilePage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
