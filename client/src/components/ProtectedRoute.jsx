import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** Where each role lands after signing in: owners open their dashboard, the platform admin the admin panel, customers the Explore page. */
export const homeFor = (role) => (role === 'owner' ? '/dashboard' : role === 'super_admin' ? '/super-admin' : '/');

/** The page a user was heading to before signing in, unless their role may not open it. */
function landingFor(role, from) {
  const path = from?.pathname;
  if (!path) return homeFor(role);
  if (path.startsWith('/dashboard') && role !== 'owner') return homeFor(role);
  if (path.startsWith('/my-appointments') && role !== 'customer') return homeFor(role);
  if (path.startsWith('/super-admin') && role !== 'super_admin') return homeFor(role);
  return `${path}${from.search || ''}`;
}

/**
 * Route guard.
 * - `guestOnly`: signed-in users leave login / register for the page they came from, or their own home.
 * - `role`: only that role may enter; guests go to /login, the other role to their own home.
 */
export default function ProtectedRoute({ guestOnly = false, role }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (guestOnly) return isAuthenticated ? <Navigate to={landingFor(user.role, location.state?.from)} replace /> : <Outlet />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}
