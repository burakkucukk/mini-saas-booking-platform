import { CalendarCheck, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import LanguageToggle from '../ui/LanguageToggle';

const POINT_KEYS = ['auth.shell.point1', 'auth.shell.point2', 'auth.shell.point3'];

/** Two-column shell for login / register: brand panel on desktop, form on every screen size. */
export default function AuthShell({ title, subtitle, children, footer }) {
  const { t } = useTranslation();
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500">
            <CalendarCheck size={22} />
          </div>
          <span className="text-lg font-semibold">Mini-SaaS</span>
        </div>
        <div>
          <h2 className="max-w-md text-4xl font-bold leading-tight">{t('auth.shell.headline')}</h2>
          <ul className="mt-8 space-y-3 text-slate-300">
            {POINT_KEYS.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <CheckCircle2 size={20} className="text-emerald-400" /> {t(p)}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-slate-500">{t('auth.shell.tagline')}</p>
      </div>

      <div className="relative flex items-center justify-center px-4 py-10 sm:px-8">
        <LanguageToggle className="absolute right-4 top-4 sm:right-8 sm:top-6" />
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <CalendarCheck size={20} />
            </div>
            <span className="font-semibold text-slate-900">Mini-SaaS</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-6 text-center text-sm text-slate-500">{footer}</div>
        </div>
      </div>
    </div>
  );
}
