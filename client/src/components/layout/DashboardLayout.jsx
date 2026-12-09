import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, CalendarCheck, CalendarDays, Clock, Contact, CreditCard, LayoutDashboard, LogOut, Menu, Briefcase, ShieldAlert, Settings, Star, Users, X } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import BookingLink from './BookingLink';
import NotificationBell from '../notifications/NotificationBell';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/dashboard/appointments', label: 'Appointments', icon: CalendarDays },
  { to: '/dashboard/customers', label: 'Customers', icon: Contact },
  { to: '/dashboard/reviews', label: 'Reviews', icon: Star },
  { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/dashboard/services', label: 'Services', icon: Briefcase },
  { to: '/dashboard/staff', label: 'Staff', icon: Users },
  { to: '/dashboard/working-hours', label: 'Working Hours', icon: Clock },
  { to: '/dashboard/billing', label: 'Billing', icon: CreditCard },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings },
];

// Data-dense pages get more horizontal room.
const WIDE_ROUTES = ['/dashboard/appointments', '/dashboard/customers', '/dashboard/settings', '/dashboard/analytics'];

/** Shown on every dashboard page while the platform has suspended this business. */
function SuspendedBanner() {
  return (
    <div role="alert" className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:items-center sm:p-5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
        <ShieldAlert size={20} />
      </span>
      <div>
        <p className="text-sm font-semibold text-rose-900">Account Suspended</p>
        <p className="mt-0.5 text-sm text-rose-800/80">
          Your business is hidden from Explore and your booking page is closed. You can view your data, but changes are disabled. Please contact support to restore access.
        </p>
      </div>
    </div>
  );
}

function SidebarContent({ onNavigate }) {
  const { user, business, logout } = useAuth();
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="flex h-full flex-col bg-slate-900 text-slate-300">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-white">
          <CalendarCheck size={20} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{business.name}</p>
          <p className="text-xs text-slate-400">Business Owner · {business.plan === 'pro' ? 'Pro' : 'Free'}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-indigo-500/15 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-3 p-3">
        <BookingLink />
        <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-semibold text-white">{initials}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
          </div>
          <button onClick={logout} aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white">
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DashboardLayout() {
  const [open, setOpen] = useState(false);
  const { business, updateBusiness } = useAuth();
  const location = useLocation();

  // Pick up plan / suspension changes made by the platform since the last sign-in.
  useEffect(() => {
    api
      .get('/auth/me')
      .then(({ data }) => data.business && updateBusiness({ plan: data.business.plan, status: data.business.status }))
      .catch(() => {});
  }, [updateBusiness]);
  const wide = WIDE_ROUTES.some((r) => location.pathname.startsWith(r));

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile top bar + drawer */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100">
          <Menu size={22} />
        </button>
        <p className="truncate text-sm font-semibold text-slate-900">{business.name}</p>
        <NotificationBell />
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 shadow-2xl">
            <button onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-slate-400 hover:text-white">
              <X size={20} />
            </button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      {/* Desktop top bar */}
      <div className="sticky top-0 z-30 hidden h-14 items-center justify-end border-b border-slate-200/70 bg-slate-50/85 px-8 backdrop-blur lg:ml-64 lg:flex">
        <NotificationBell />
      </div>

      <main className="lg:pl-64">
        <div key={location.pathname} className={`mx-auto px-4 py-6 sm:px-6 lg:px-8 lg:py-8 ${wide ? 'max-w-7xl' : 'max-w-5xl'}`}>
          {business.status === 'suspended' && <SuspendedBanner />}
          <Outlet />
        </div>
      </main>
    </div>
  );
}
