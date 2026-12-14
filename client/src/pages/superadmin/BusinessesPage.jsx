import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, Building2, CheckCircle2, ExternalLink, Repeat, Search } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, Select, Skeleton } from '../../components/ui';
import { formatPrice } from '../../utils/format';

function useDebounced(value, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

function TableSkeleton() {
  return (
    <div className="divide-y divide-slate-100">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="h-9 w-9 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="hidden h-6 w-16 sm:block" />
          <Skeleton className="h-8 w-32" />
        </div>
      ))}
    </div>
  );
}

export default function BusinessesPage() {
  const toast = useToast();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [plan, setPlan] = useState('');
  const [status, setStatus] = useState('');
  const [businesses, setBusinesses] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [toSuspend, setToSuspend] = useState(null);
  const term = useDebounced(search.trim());

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/super-admin/businesses', { params: { search: term || undefined, plan: plan || undefined, status: status || undefined } });
      setBusinesses(data.businesses);
    } catch (err) {
      setBusinesses([]);
      toast.error(parseError(err).message);
    }
  }, [term, plan, status, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const patch = async (business, field, value, message) => {
    setBusyId(business.id);
    try {
      const { data } = await api.patch(`/super-admin/businesses/${business.id}/${field}`, { [field]: value });
      setBusinesses((list) => list.map((b) => (b.id === business.id ? data.business : b)));
      toast.success(message);
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setBusyId(null);
      setToSuspend(null);
    }
  };

  const toggleStatus = (b) => (b.status === 'active' ? setToSuspend(b) : patch(b, 'status', 'active', t('superAdmin.activeAgain', { name: b.name })));
  const switchPlan = (b) => {
    const next = b.plan === 'pro' ? 'free' : 'pro';
    return patch(b, 'plan', next, t('superAdmin.planChanged', { name: b.name, plan: t(`plans.${next}`) }));
  };

  return (
    <>
      <PageHeader title={t('superAdmin.nav.businesses')} description={t('superAdmin.businessesDescription')} />

      <Card className="border-slate-200/80">
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-[1fr_160px_160px]">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('superAdmin.searchPlaceholder')}
              aria-label={t('explore.searchLabel')}
              className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <Select aria-label={t('superAdmin.filterPlan')} value={plan} onChange={(e) => setPlan(e.target.value)}>
            <option value="">{t('superAdmin.allPlans')}</option>
            <option value="free">{t('plans.free')}</option>
            <option value="pro">{t('plans.pro')}</option>
          </Select>
          <Select aria-label={t('appointments.filterStatus')} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{t('appointments.allStatuses')}</option>
            <option value="active">{t('common.active')}</option>
            <option value="suspended">{t('superAdmin.suspended')}</option>
          </Select>
        </div>

        {businesses === null ? (
          <TableSkeleton />
        ) : businesses.length === 0 ? (
          <EmptyState icon={Building2} title={t('superAdmin.noBusinessesTitle')} description={t('superAdmin.noBusinessesHint')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">{t('superAdmin.colBusiness')}</th>
                  <th className="px-3 py-3 font-medium">{t('superAdmin.colOwner')}</th>
                  <th className="px-3 py-3 font-medium">{t('superAdmin.colPlan')}</th>
                  <th className="px-3 py-3 font-medium">{t('invoiceReceipt.status')}</th>
                  <th className="px-3 py-3 text-right font-medium">{t('nav.staff')}</th>
                  <th className="px-3 py-3 text-right font-medium">{t('nav.services')}</th>
                  <th className="px-3 py-3 text-right font-medium">{t('customers.bookings')}</th>
                  <th className="px-3 py-3 text-right font-medium">{t('analytics.revenue')}</th>
                  <th className="px-5 py-3 text-right font-medium">{t('superAdmin.colActions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {businesses.map((b) => (
                  <tr key={b.id} className={`transition hover:bg-slate-50/60 ${b.status === 'suspended' ? 'bg-rose-50/30' : ''}`}>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{b.name}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-500">
                        <span className="font-mono">/{b.slug}</span> · {t(`category.${b.category}`, { defaultValue: b.category })}
                        <a href={`/book/${b.slug}`} target="_blank" rel="noreferrer" aria-label={t('superAdmin.openBookingPage', { name: b.name })} className="text-slate-400 hover:text-indigo-600">
                          <ExternalLink size={12} />
                        </a>
                      </p>
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="text-slate-800">{b.ownerName}</p>
                      <p className="text-xs text-slate-500">{b.ownerEmail}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <Badge tone={b.plan === 'pro' ? 'indigo' : 'slate'}>{b.plan === 'pro' ? t('plans.pro') : t('plans.free')}</Badge>
                    </td>
                    <td className="px-3 py-3.5">
                      <Badge tone={b.status === 'active' ? 'emerald' : 'rose'}>{b.status === 'active' ? t('common.active') : t('superAdmin.suspended')}</Badge>
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-slate-700">{b.staffCount}</td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-slate-700">{b.serviceCount}</td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-slate-700">{b.appointmentCount}</td>
                    <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-emerald-600">{formatPrice(b.completedRevenue)}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2 whitespace-nowrap">
                        <Button variant="secondary" className="!px-3 !py-1.5 whitespace-nowrap" icon={Repeat} disabled={busyId === b.id} onClick={() => switchPlan(b)}>
                          {b.plan === 'pro' ? t('superAdmin.toFree') : t('superAdmin.toPro')}
                        </Button>
                        <Button
                          variant={b.status === 'active' ? 'secondary' : 'primary'}
                          className={`!px-3 !py-1.5 whitespace-nowrap ${b.status === 'active' ? 'hover:!border-rose-200 hover:!bg-rose-50 hover:!text-rose-600' : ''}`}
                          icon={b.status === 'active' ? Ban : CheckCircle2}
                          disabled={busyId === b.id}
                          onClick={() => toggleStatus(b)}
                        >
                          {b.status === 'active' ? t('superAdmin.suspend') : t('superAdmin.activate')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(toSuspend)}
        title={t('superAdmin.suspendTitle')}
        message={toSuspend ? t('superAdmin.suspendMessage', { name: toSuspend.name }) : ''}
        confirmLabel={t('superAdmin.suspend')}
        loading={busyId !== null}
        onConfirm={() => patch(toSuspend, 'status', 'suspended', t('superAdmin.suspendedToast', { name: toSuspend.name }))}
        onClose={() => setToSuspend(null)}
      />
    </>
  );
}
