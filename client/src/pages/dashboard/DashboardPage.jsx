import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Briefcase, CalendarCheck, CalendarClock, CalendarDays, Wallet } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Avatar, Button, Card, EmptyState, PageHeader, Skeleton } from '../../components/ui';
import StatusBadge from '../../components/appointments/StatusBadge';
import { formatClock, formatDateShort } from '../../utils/dates';
import { formatPrice, greetingName } from '../../utils/format';
import BookingQrCard from './BookingQrCard';
import WaitlistOverviewCard from './WaitlistOverviewCard';

const TONES = {
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  slate: 'bg-slate-100 text-slate-600',
};

function Kpi({ icon: Icon, label, children, tone, loading, to }) {
  const { t } = useTranslation();
  return (
    <Card className="border-slate-200/80 p-5">
      <div className="flex items-start justify-between">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONES[tone]}`}>
          <Icon size={20} />
        </div>
        {to && (
          <Link to={to} aria-label={t('dashboard.goTo', { label })} className="rounded text-slate-400 hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
            <ArrowRight size={18} />
          </Link>
        )}
      </div>
      <p className="mt-4 text-sm text-slate-500">{label}</p>
      {loading ? <Skeleton className="mt-1.5 h-8 w-24" /> : <div className="mt-0.5 text-3xl font-bold tracking-tight text-slate-900">{children}</div>}
    </Card>
  );
}

function UpcomingList({ items }) {
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((a) => (
        <li key={a.id}>
          <Link
            to={`/dashboard/appointments?view=day&date=${a.date}`}
            className="flex items-center gap-4 px-5 py-3.5 transition hover:bg-slate-50 focus:outline-none focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
          >
            <div className="w-16 shrink-0 text-center">
              <p className="text-sm font-semibold text-slate-900">{formatClock(a.startTime)}</p>
              <p className="text-xs text-slate-500">{formatDateShort(a.date)}</p>
            </div>
            <Avatar name={a.clientName} seed={a.clientPhone} size="sm" className="hidden sm:flex" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{a.clientName}</p>
              <p className="truncate text-xs text-slate-500">
                {a.service.title} · {a.staff.name}
              </p>
            </div>
            <StatusBadge status={a.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  const { user, business } = useAuth();
  const toast = useToast();
  const { t } = useTranslation();
  const [data, setData] = useState(null);

  useEffect(() => {
    api
      .get('/business/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => toast.error(parseError(err).message));
  }, [toast]);

  const loading = data === null;

  return (
    <>
      <PageHeader title={t('dashboard.welcome', { name: greetingName(user.name) })} description={t('dashboard.overview', { name: business.name })} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={CalendarDays} label={t('dashboard.today')} tone="indigo" loading={loading} to="/dashboard/appointments?view=day">
          {data?.todayCount}
        </Kpi>
        <Kpi icon={CalendarClock} label={t('dashboard.upcoming')} tone="slate" loading={loading} to="/dashboard/appointments?view=week">
          {data?.upcomingCount}
        </Kpi>
        <Kpi icon={Wallet} label={t('dashboard.monthRevenue')} tone="emerald" loading={loading}>
          {formatPrice(data?.monthRevenue ?? 0)}
        </Kpi>
        <Kpi icon={Briefcase} label={t('dashboard.servicesStaff')} tone="amber" loading={loading} to="/dashboard/services">
          {data?.activeServices}
          <span className="text-base font-medium text-slate-400"> {t('dashboard.servicesLower')} · </span>{data?.activeStaff}
          <span className="text-base font-medium text-slate-400"> {t('dashboard.staffLower')}</span>
        </Kpi>
      </div>

      <Card className="mt-6 overflow-hidden border-slate-200/80">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">{t('dashboard.upcoming')}</h2>
          <Link to="/dashboard/appointments" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700">
            {t('dashboard.viewCalendar')} <ArrowRight size={14} />
          </Link>
        </div>
        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : data.upcoming.length === 0 ? (
          <EmptyState
            icon={CalendarCheck}
            title={t('dashboard.emptyTitle')}
            description={t('dashboard.emptyHint')}
            action={
              <Link to="/dashboard/appointments">
                <Button variant="secondary">{t('dashboard.openCalendar')}</Button>
              </Link>
            }
          />
        ) : (
          <UpcomingList items={data.upcoming} />
        )}
      </Card>

      <WaitlistOverviewCard />

      <div className="mt-6">
        <BookingQrCard />
      </div>

      {!loading && data.activeServices === 0 && (
        <Card className="mt-6 border-indigo-100 bg-indigo-50/50 p-5 text-sm text-indigo-900">
          <strong className="font-semibold">{t('dashboard.nextStep')}</strong> {t('dashboard.nextStepText')}{' '}
          <Link to="/dashboard/services" className="font-semibold underline">
            {t('dashboard.addService')}
          </Link>
        </Card>
      )}
    </>
  );
}
