import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { homeFor } from '../../components/ProtectedRoute';

const HOME_LABEL = { owner: 'Back to Dashboard', super_admin: 'Back to Super Admin', customer: 'Back to Explore' };

export default function NotFoundPage() {
  const { user } = useAuth();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
        <Compass size={32} />
      </div>
      <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Error 404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">The page you are looking for does not exist or may have been moved.</p>
      <Link
        to={user ? homeFor(user.role) : '/'}
        className="mt-8 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
      >
        {user ? HOME_LABEL[user.role] : 'Back to Explore'}
      </Link>
    </main>
  );
}
