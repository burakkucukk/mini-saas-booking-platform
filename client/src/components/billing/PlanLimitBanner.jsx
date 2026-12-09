import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Upgrade prompt shown when the backend refuses a create because of the plan limit (PLAN_LIMIT_REACHED). */
export default function PlanLimitBanner({ message, onDismiss }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="mb-6 flex items-start gap-4 rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50 to-white p-4 shadow-soft sm:items-center sm:p-5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
        <Sparkles size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">{t('planLimit.title')}</p>
        <p className="mt-0.5 text-sm text-slate-600">{message}</p>
      </div>
      <Link
        to="/dashboard/billing"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
      >
        {t('planLimit.upgrade')} <ArrowRight size={15} />
      </Link>
      {onDismiss && (
        <button onClick={onDismiss} aria-label={t('common.dismiss')} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
          <X size={16} />
        </button>
      )}
    </div>
  );
}
