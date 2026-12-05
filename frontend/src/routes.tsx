import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { useAuth } from './hooks/useAuth';
import AdminDashboardPage from './pages/admin/admin-dashboard';
import AttendeeDashboardPage from './pages/attendee/attendee-dashboard';
import ForgetPasswordPage from './pages/auth/forgetPassword';
import LoginPage from './pages/auth/login';
import OrganizerSignupPage from './pages/auth/organizerSignup';
import ResetPasswordPage from './pages/auth/resetPassword';
import SignupPage from './pages/auth/signup';
import MemberDashboardPage from './pages/member/member-dashboard';
import EventDetailPage from './pages/member/organizer/eventDetailPage';
import EventsPage from './pages/member/organizer/eventsPage';
import OrganizationPage from './pages/member/organizer/organizationPage';
import ChangePasswordPage from './pages/shared/changePassword';
import DashboardPage from './pages/shared/dashboard';
import OrganizersDirectoryPage from './pages/shared/organizersDirectory';
import UsersDirectoryPage from './pages/shared/usersDirectory';
import { getDashboardPath } from './utils/navigation';

function RootRedirect() {
  const { isAuthenticated, user } = useAuth();
  return (
    <Navigate
      to={isAuthenticated && user ? getDashboardPath(user.role) : '/login'}
      replace
    />
  );
}

function RoleDashboardRedirect() {
  const { user } = useAuth();
  return <Navigate to={getDashboardPath(user?.role)} replace />;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        {/* Public auth routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/organizer/register" element={<OrganizerSignupPage />} />
        <Route path="/forgot-password" element={<ForgetPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Role dashboards */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/attendee/dashboard"
          element={
            <ProtectedRoute allowedRoles={['attendee']}>
              <AttendeeDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/member/dashboard"
          element={
            <ProtectedRoute allowedRoles={['organizer', 'pos', 'scanner']}>
              <MemberDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <RoleDashboardRedirect />
            </ProtectedRoute>
          }
        />

        {/* Protected organizer routes */}
        <Route
          path="/events"
          element={
            <ProtectedRoute allowedRoles={['organizer']}>
              <EventsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/:id"
          element={
            <ProtectedRoute allowedRoles={['organizer']}>
              <EventDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organization"
          element={
            <ProtectedRoute allowedRoles={['organizer']}>
              <OrganizationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute allowedRoles={['organizer']}>
              <UsersDirectoryPage />
            </ProtectedRoute>
          }
        />

        {/* Shared authenticated routes */}
        <Route
          path="/organizers"
          element={
            <ProtectedRoute>
              <OrganizersDirectoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/security"
          element={
            <ProtectedRoute>
              <ChangePasswordPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
