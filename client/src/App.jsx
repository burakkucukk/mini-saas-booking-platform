import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { FavoritesProvider } from './context/FavoritesContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './components/layout/DashboardLayout';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import ServicesPage from './pages/services/ServicesPage';
import StaffPage from './pages/staff/StaffPage';
import WorkingHoursPage from './pages/schedule/WorkingHoursPage';
import AppointmentsPage from './pages/calendar/AppointmentsPage';
import CustomersPage from './pages/customers/CustomersPage';
import SettingsPage from './pages/settings/SettingsPage';
import ReviewsPage from './pages/reviews/ReviewsPage';
import MyAppointmentsPage from './pages/account/MyAppointmentsPage';
import ExplorePage from './pages/discover/ExplorePage';
import BookingPage from './pages/booking/BookingPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <FavoritesProvider>
            <Routes>
              <Route element={<ProtectedRoute guestOnly />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
              </Route>

              <Route element={<ProtectedRoute role="customer" />}>
                <Route path="/my-appointments" element={<MyAppointmentsPage />} />
              </Route>

              <Route element={<ProtectedRoute role="owner" />}>
                <Route path="/dashboard" element={<DashboardLayout />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="appointments" element={<AppointmentsPage />} />
                  <Route path="customers" element={<CustomersPage />} />
                  <Route path="reviews" element={<ReviewsPage />} />
                  <Route path="services" element={<ServicesPage />} />
                  <Route path="staff" element={<StaffPage />} />
                  <Route path="working-hours" element={<WorkingHoursPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>
              </Route>

              <Route path="/book/:slug" element={<BookingPage />} />
              <Route path="/" element={<ExplorePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </FavoritesProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
