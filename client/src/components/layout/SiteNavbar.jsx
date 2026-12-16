import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { UserAvatar } from '../ui';
import NotificationBell from '../notifications/NotificationBell';
import LanguageToggle from '../ui/LanguageToggle';

/** Public top bar (Explore + booking page). Adapts to guest / customer / business owner. */
export default function SiteNavbar() {
  const { user, isOwner, isCustomer, isSuperAdmin, logout } = useAuth();
  const toast = useToast();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const signOut = () => {
    logout();
    navigate('/login', { replace: true });
    toast.info(t('auth.signedOut'));
  };

  return (
    <nav className="sticky top-0 z-[1000] border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg focus:outline-none sm:gap-2.5 focus-visible:ring-2 focus-visible:ring-indigo-500">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 sm:h-9 sm:w-9 text-white shadow-sm">
            <CalendarCheck size={20} />
          </span>
          <span className="whitespace-nowrap text-base font-bold tracking-tight text-slate-900 sm:text-lg">Mini-SaaS</span>
        </Link>

        <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-2">
          <LanguageToggle />
          {user && <NotificationBell />}
          {isOwner && (
            <Link to="/dashboard" className="shrink-0 whitespace-nowrap rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold sm:px-4 sm:py-2 sm:text-sm text-white shadow-sm transition hover:bg-indigo-700">
              {t('nav.goToDashboard')}
            </Link>
          )}
          {isSuperAdmin && (
            <Link to="/super-admin" className="shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 sm:px-4 sm:py-2 sm:text-sm">
              {t('nav.platformAdmin')}
            </Link>
          )}
          {isCustomer && (
            <>
              <Link to="/my-appointments" aria-label={t('nav.myBookings')} className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-slate-100 sm:pr-3">
                <UserAvatar user={user} size="sm" />
                <span className="hidden text-sm font-semibold text-slate-700 sm:inline">{t('nav.myBookings')}</span>
              </Link>
              <button onClick={signOut} aria-label={t('nav.signOut')} className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-sm font-semibold text-slate-600 sm:px-3 transition hover:bg-slate-100">
                <LogOut size={16} /> <span className="hidden sm:inline">{t('nav.signOut')}</span>
              </button>
            </>
          )}
          {!user && (
            <>
              <Link to="/login" className="shrink-0 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:px-4 sm:py-2 sm:text-sm">
                {t('nav.signIn')}
              </Link>
              <Link to="/register" className="shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 sm:px-4 sm:py-2 sm:text-sm">
                {t('nav.signUp')}
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
