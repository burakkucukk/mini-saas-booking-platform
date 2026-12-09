import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LanguageToggle from '../../components/ui/LanguageToggle';
import { useAuth } from '../../context/AuthContext';
import { homeFor } from '../../components/ProtectedRoute';

const HOME_LABEL = { owner: 'notFound.backDashboard', super_admin: 'notFound.backSuperAdmin', customer: 'notFound.backExplore' };

export default function NotFoundPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <LanguageToggle className="absolute right-4 top-4 sm:right-6 sm:top-6" />
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
        <Compass size={32} />
      </div>
      <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">{t('notFound.eyebrow')}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{t('notFound.title')}</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">{t('notFound.description')}</p>
      <Link
        to={user ? homeFor(user.role) : '/'}
        className="mt-8 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
      >
        {t(user ? HOME_LABEL[user.role] : 'notFound.backExplore')}
      </Link>
    </main>
  );
}
