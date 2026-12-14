import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LanguageToggle from '../../components/ui/LanguageToggle';
import { Building2, LayoutDashboard, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV = [
  { to: '/super-admin', label: 'superAdmin.nav.overview', icon: LayoutDashboard, end: true },
  { to: '/super-admin/businesses', label: 'superAdmin.nav.businesses', icon: Building2 },
];

function Sidebar({ onNavigate }) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const signOut = () => {
    logout();
    navigate('/login', { replace: true });
  };
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-950 text-slate-300">
      <div className="flex shrink-0 items-center gap-3 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-white">
          <ShieldCheck size={20} />
        </div>
        <div>
          <p className="text-sm font-semibold text-white">{t('superAdmin.title')}</p>
          <p className="text-xs text-slate-500">{t('superAdmin.subtitle')}</p>
        </div>
      </div>
      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-indigo-500/15 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'}`
            }
          >
            <Icon size={18} /> {t(label)}
          </NavLink>
        ))}
      </nav>
      <div className="shrink-0 space-y-2 p-3">
        <LanguageToggle variant="dark" className="w-full justify-center" />
        <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-semibold text-white">PA</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <button onClick={signOut} aria-label={t('nav.signOut')} title={t('nav.signOut')} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-900 hover:text-white">
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SuperAdminLayout() {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <Sidebar />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} aria-label={t('layout.openMenu')} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100">
          <Menu size={22} />
        </button>
        <p className="text-sm font-semibold text-slate-900">{t('superAdmin.title')}</p>
        <LanguageToggle />
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 shadow-2xl">
            <button onClick={() => setOpen(false)} aria-label={t('layout.closeMenu')} className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-slate-400 hover:text-white">
              <X size={20} />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main className="lg:pl-64">
        <div key={location.pathname} className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
