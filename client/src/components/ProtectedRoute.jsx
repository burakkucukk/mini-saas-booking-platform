import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** Guards owner-only routes. `guestOnly` redirects signed-in users away from login/register. */
export default function ProtectedRoute({ guestOnly = false }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (guestOnly) return isAuthenticated ? <Navigate to="/dashboard" replace /> : <Outlet />;
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace state={{ from: location }} />;
}
