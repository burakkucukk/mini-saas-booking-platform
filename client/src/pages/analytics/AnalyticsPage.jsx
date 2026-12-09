import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, CalendarCheck, CheckCircle2, CircleDollarSign, Download, Hourglass, Percent, TrendingUp, UserX, XCircle } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Button, Card, PageHeader, Skeleton } from '../../components/ui';
import { AXIS_PROPS, CHART_COLORS, ChartCard, ChartTooltip } from '../../components/charts/ChartParts';
import { downloadFile } from '../../utils/download';
import { formatPrice } from '../../utils/format';
import { formatClock } from '../../utils/dates';
import { currentLocale } from '../../i18n';

const RANGES = [
  { value: '7d', label: 'analytics.range7d' },
  { value: '30d', label: 'analytics.range30d' },
  { value: '90d', label: 'analytics.range90d' },
  { value: 'all', label: 'analytics.rangeAll' },
];

const TONES = {
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  slate: 'bg-slate-100 text-slate-600',
};

const compactTry = (v) => (v >= 1000 ? `₺${(v / 1000).toFixed(v % 1000 ? 1 : 0)}k` : `₺${v}`);
const shortDate = (str) => new Date(`${str}T00:00:00Z`).toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric', timeZone: 'UTC' });

function Kpi({ icon: Icon, label, value, hint, tone, loading }) {
  return (
    <Card className="border-slate-200/80 p-5">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${TONES[tone]}`}>
        <Icon size={20} />
      </div>
      <p className="mt-4 text-sm text-slate-500">{label}</p>
      {loading ? <Skeleton className="mt-1.5 h-8 w-24" /> : <p className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{value}</p>}
      {hint && !loading && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}

function RangeTabs({ value, onChange }) {
  const { t } = useTranslation();
  return (
    <div role="tablist" aria-label={t('analytics.dateRange')} className="inline-flex rounded-xl bg-slate-100 p-1">
      {RANGES.map((r) => (
        <button
          key={r.value}
          type="button"
          role="tab"
          aria-selected={value === r.value}
          onClick={() => onChange(r.value)}
          className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
            value === r.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          {t(r.label)}
        </button>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const toast = useToast();
  const { t } = useTranslation();
  const NO_DATA = { title: t('analytics.noDataTitle'), description: t('analytics.noDataHint') };
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [exporting, setExporting] = useState('');

  useEffect(() => {
    let cancelled = false;
    setData(null);
    api
      .get('/business/analytics', { params: { range } })
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => {
        if (cancelled) return;
        toast.error(parseError(err).message);
        setData({ summary: null, trend: [], staffPerformance: [], topServices: [], peakHours: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [range, toast]);

  const exportCsv = async (kind) => {
    setExporting(kind);
    try {
      await downloadFile(`/business/export/${kind}.csv`, `${kind}.csv`);
      toast.success(kind === 'appointments' ? t('analytics.csvAppointments') : t('analytics.csvCustomers'));
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setExporting('');
    }
  };

  const loading = data === null;
  const s = data?.summary;
  const hasTrend = data?.trend?.some((p) => p.bookings > 0 || p.revenue > 0);
  const hasStaff = data?.staffPerformance?.some((p) => p.totalAppointments > 0);
  const hasPeaks = data?.peakHours?.some((h) => h.bookings > 0);
  const weekly = data?.trendGranularity === 'week';

  return (
    <>
      <PageHeader
        title={t('analytics.title')}
        description={t('analytics.description')}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={Download} loading={exporting === 'appointments'} onClick={() => exportCsv('appointments')}>
              {t('analytics.exportAppointments')}
            </Button>
            <Button variant="secondary" icon={Download} loading={exporting === 'customers'} onClick={() => exportCsv('customers')}>
              {t('analytics.exportCustomers')}
            </Button>
          </div>
        }
      />

      <div className="mb-6">
        <RangeTabs value={range} onChange={setRange} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={CircleDollarSign} tone="emerald" label={t('analytics.totalRevenue')} value={s && formatPrice(s.totalRevenue)} hint={t('analytics.totalRevenueHint')} loading={loading} />
        <Kpi icon={Hourglass} tone="indigo" label={t('analytics.expectedRevenue')} value={s && formatPrice(s.expectedRevenue)} hint={t('analytics.expectedRevenueHint')} loading={loading} />
        <Kpi icon={CalendarCheck} tone="slate" label={t('appointments.total')} value={s?.totalBookings} hint={s && t('analytics.cancelledCount', { count: s.cancelledCount })} loading={loading} />
        <Kpi icon={TrendingUp} tone="amber" label={t('analytics.avgValue')} value={s && formatPrice(s.averageTicket)} hint={t('analytics.avgValueHint')} loading={loading} />
        <Kpi icon={CheckCircle2} tone="emerald" label={t('status.completed')} value={s?.completedCount} hint={t('analytics.completedHint')} loading={loading} />
        <Kpi icon={Percent} tone="emerald" label={t('appointments.completionRate')} value={s && `${s.completionRate}%`} loading={loading} />
        <Kpi icon={XCircle} tone="rose" label={t('analytics.cancellationRate')} value={s && `${s.cancellationRate}%`} loading={loading} />
        <Kpi icon={UserX} tone="amber" label={t('appointments.noShowRate')} value={s && `${s.noShowRate}%`} loading={loading} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <ChartCard
          className="lg:col-span-3"
          title={t('analytics.trendTitle')}
          subtitle={weekly ? t('analytics.trendWeekly') : t('analytics.trendDaily')}
          loading={loading}
          empty={!hasTrend && NO_DATA}
          height={320}
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data?.trend} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART_COLORS.indigo} stopOpacity={0.25} />
                  <stop offset="100%" stopColor={CHART_COLORS.indigo} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" tickFormatter={shortDate} minTickGap={24} {...AXIS_PROPS} />
              <YAxis yAxisId="rev" tickFormatter={compactTry} width={56} {...AXIS_PROPS} />
              <YAxis yAxisId="cnt" orientation="right" allowDecimals={false} width={32} {...AXIS_PROPS} />
              <Tooltip
                content={<ChartTooltip labelFormatter={(d) => (weekly ? t('analytics.weekOf', { date: shortDate(d) }) : shortDate(d))} valueFormatter={(v, key) => (key === 'revenue' ? formatPrice(v) : v)} />}
              />
              <Area yAxisId="rev" type="monotone" dataKey="revenue" name={t('analytics.revenue')} stroke={CHART_COLORS.indigo} strokeWidth={2} fill="url(#revFill)" />
              <Line yAxisId="cnt" type="monotone" dataKey="bookings" name={t('analytics.bookings')} stroke={CHART_COLORS.emerald} strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard className="lg:col-span-2" title={t('analytics.staffTitle')} subtitle={t('analytics.staffSubtitle')} loading={loading} empty={!hasStaff && NO_DATA} height={300}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.staffPerformance} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barGap={6}>
              <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" interval={0} {...AXIS_PROPS} />
              <YAxis yAxisId="rev" tickFormatter={compactTry} width={56} {...AXIS_PROPS} />
              <YAxis yAxisId="cnt" orientation="right" allowDecimals={false} width={32} {...AXIS_PROPS} />
              <Tooltip cursor={{ fill: '#f1f5f9' }} content={<ChartTooltip valueFormatter={(v, key) => (key === 'revenue' ? formatPrice(v) : v)} />} />
              <Bar yAxisId="rev" dataKey="revenue" name={t('analytics.revenue')} fill={CHART_COLORS.indigo} radius={[6, 6, 0, 0]} maxBarSize={44} />
              <Bar yAxisId="cnt" dataKey="completedAppointments" name={t('status.completed')} fill={CHART_COLORS.emerald} radius={[6, 6, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={t('analytics.topServicesTitle')} subtitle={t('analytics.topServicesSubtitle')} loading={loading} empty={!data?.topServices?.length && NO_DATA} height={300}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.topServices} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} {...AXIS_PROPS} />
              <YAxis type="category" dataKey="title" width={110} {...AXIS_PROPS} />
              <Tooltip cursor={{ fill: '#f1f5f9' }} content={<ChartTooltip valueFormatter={(v, key) => (key === 'revenue' ? formatPrice(v) : v)} />} />
              <Bar dataKey="bookings" name={t('analytics.bookings')} fill={CHART_COLORS.amber} radius={[0, 6, 6, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard className="lg:col-span-3" title={t('analytics.peakTitle')} subtitle={t('analytics.peakSubtitle')} loading={loading} empty={!hasPeaks && NO_DATA} height={260}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.peakHours} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="hour" tickFormatter={(h) => formatClock(`${h}:00`)} interval={0} {...AXIS_PROPS} />
              <YAxis allowDecimals={false} {...AXIS_PROPS} />
              <Tooltip cursor={{ fill: '#f1f5f9' }} content={<ChartTooltip labelFormatter={(h) => formatClock(`${h}:00`)} />} />
              <Bar dataKey="bookings" name={t('analytics.bookings')} fill={CHART_COLORS.indigo} radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {!loading && !s?.totalBookings && (
        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-500">
          <BarChart3 size={16} /> {t('analytics.nothingBooked')}
        </p>
      )}
    </>
  );
}
