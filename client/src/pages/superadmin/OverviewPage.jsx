import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Building2, CalendarCheck, Crown, DollarSign, Users } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card, PageHeader, Skeleton } from '../../components/ui';
import { AXIS_PROPS, CHART_COLORS, ChartCard, ChartTooltip } from '../../components/charts/ChartParts';
import { currencyFormatter } from '../../utils/format';
import { currentLocale } from '../../i18n';

const TONES = {
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  slate: 'bg-slate-100 text-slate-600',
};

const shortDate = (str) => new Date(`${str}T00:00:00Z`).toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric', timeZone: 'UTC' });

function Kpi({ icon: Icon, label, value, hint, tone, loading }) {
  return (
    <Card className="border-slate-200/80 p-5">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONES[tone]}`}>
        <Icon size={20} />
      </div>
      <p className="mt-4 text-sm text-slate-500">{label}</p>
      {loading ? <Skeleton className="mt-1.5 h-8 w-24" /> : <p className="mt-0.5 text-3xl font-bold tracking-tight text-slate-900">{value}</p>}
      {hint && !loading && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}

const PLAN_COLORS = { free: CHART_COLORS.slate, pro: CHART_COLORS.indigo };
export default function OverviewPage() {
  const toast = useToast();
  const { t } = useTranslation();
  const [data, setData] = useState(null);

  useEffect(() => {
    api
      .get('/super-admin/overview')
      .then((res) => setData(res.data))
      .catch((err) => toast.error(parseError(err).message));
  }, [toast]);

  const loading = !data;
  const plans = data?.planDistribution.map((p) => ({ ...p, name: t(`plans.${p.plan}`) }));
  const noBusinesses = data && data.totalBusinesses === 0;
  const noVolume = data && !data.bookingVolume.some((d) => d.bookings > 0);

  return (
    <>
      <PageHeader title={t('superAdmin.overviewTitle')} description={t('superAdmin.overviewDescription')} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Kpi icon={Building2} tone="indigo" label={t('superAdmin.totalBusinesses')} value={data?.totalBusinesses} hint={data && t('superAdmin.activeSuspended', { active: data.activeBusinesses, suspended: data.suspendedBusinesses })} loading={loading} />
        <Kpi icon={Crown} tone="amber" label={t('superAdmin.activePro')} value={data?.activeProBusinesses} loading={loading} />
        <Kpi icon={DollarSign} tone="emerald" label={t('superAdmin.mrr')} value={data && currencyFormatter('USD', 0).format(data.estimatedMRR)} hint={t('superAdmin.mrrHint')} loading={loading} />
        <Kpi icon={Users} tone="slate" label={t('superAdmin.totalCustomers')} value={data?.totalCustomers} loading={loading} />
        <Kpi icon={CalendarCheck} tone="indigo" label={t('superAdmin.totalBookings')} value={data?.totalAppointments} loading={loading} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <ChartCard title={t('superAdmin.planDistribution')} subtitle={t('superAdmin.planDistributionSub')} loading={loading} empty={noBusinesses && { title: t('superAdmin.noBusinessesYet'), description: t('superAdmin.noBusinessesYetHint') }} height={280}>
          <div className="flex h-full flex-col">
            <div className="min-h-0 flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={plans} dataKey="count" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={3} strokeWidth={0}>
                    {plans?.map((p) => (
                      <Cell key={p.plan} fill={PLAN_COLORS[p.plan]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-2 flex justify-center gap-5 text-sm">
              {plans?.map((p) => (
                <li key={p.plan} className="flex items-center gap-2 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: PLAN_COLORS[p.plan] }} /> {p.name}
                  <span className="font-semibold tabular-nums text-slate-900">{p.count}</span>
                </li>
              ))}
            </ul>
          </div>
        </ChartCard>

        <ChartCard className="lg:col-span-2" title={t('superAdmin.volumeTitle')} subtitle={t('superAdmin.volumeSubtitle')} loading={loading} empty={noVolume && { title: t('superAdmin.noVolumeTitle'), description: t('superAdmin.noVolumeHint') }} height={280}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.bookingVolume} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="volFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART_COLORS.indigo} stopOpacity={0.25} />
                  <stop offset="100%" stopColor={CHART_COLORS.indigo} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDate} minTickGap={28} {...AXIS_PROPS} />
              <YAxis allowDecimals={false} {...AXIS_PROPS} />
              <Tooltip content={<ChartTooltip labelFormatter={shortDate} />} />
              <Area type="monotone" dataKey="bookings" name={t('analytics.bookings')} stroke={CHART_COLORS.indigo} strokeWidth={2} fill="url(#volFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </>
  );
}
