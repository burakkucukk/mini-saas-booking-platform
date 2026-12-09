import { useCallback, useEffect, useState } from 'react';
import { Ban, Building2, CheckCircle2, ExternalLink, Repeat, Search } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, Select, Skeleton } from '../../components/ui';
import { formatPrice } from '../../utils/format';

function useDebounced(value, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

const CATEGORY_LABELS = { barber: 'Barber', clinic: 'Clinic', dietitian: 'Dietitian', tailor: 'Tailor', beauty: 'Beauty', other: 'Other' };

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

  const toggleStatus = (b) => (b.status === 'active' ? setToSuspend(b) : patch(b, 'status', 'active', `${b.name} is active again.`));
  const switchPlan = (b) => {
    const next = b.plan === 'pro' ? 'free' : 'pro';
    return patch(b, 'plan', next, `${b.name} is now on the ${next === 'pro' ? 'Pro' : 'Free'} plan.`);
  };

  return (
    <>
      <PageHeader title="Businesses" description="Every business on the platform. Suspend accounts or change their plan." />

      <Card className="border-slate-200/80">
        <div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-[1fr_160px_160px]">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by business, slug, owner or email"
              aria-label="Search businesses"
              className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <Select aria-label="Filter by plan" value={plan} onChange={(e) => setPlan(e.target.value)}>
            <option value="">All plans</option>
            <option value="free">Free</option>
            <option value="pro">Pro</option>
          </Select>
          <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </Select>
        </div>

        {businesses === null ? (
          <TableSkeleton />
        ) : businesses.length === 0 ? (
          <EmptyState icon={Building2} title="No businesses found" description="Try a different search or clear the filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Business</th>
                  <th className="px-3 py-3 font-medium">Owner</th>
                  <th className="px-3 py-3 font-medium">Plan</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 text-right font-medium">Staff</th>
                  <th className="px-3 py-3 text-right font-medium">Services</th>
                  <th className="px-3 py-3 text-right font-medium">Bookings</th>
                  <th className="px-3 py-3 text-right font-medium">Revenue</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {businesses.map((b) => (
                  <tr key={b.id} className={`transition hover:bg-slate-50/60 ${b.status === 'suspended' ? 'bg-rose-50/30' : ''}`}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{b.name}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <span className="font-mono">/{b.slug}</span> · {CATEGORY_LABELS[b.category] || b.category}
                        <a href={`/book/${b.slug}`} target="_blank" rel="noreferrer" aria-label={`Open ${b.name} booking page`} className="text-slate-400 hover:text-indigo-600">
                          <ExternalLink size={12} />
                        </a>
                      </p>
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="text-slate-800">{b.ownerName}</p>
                      <p className="text-xs text-slate-500">{b.ownerEmail}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <Badge tone={b.plan === 'pro' ? 'indigo' : 'slate'}>{b.plan === 'pro' ? 'Pro' : 'Free'}</Badge>
                    </td>
                    <td className="px-3 py-3.5">
                      <Badge tone={b.status === 'active' ? 'emerald' : 'rose'}>{b.status === 'active' ? 'Active' : 'Suspended'}</Badge>
                    </td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-slate-700">{b.staffCount}</td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-slate-700">{b.serviceCount}</td>
                    <td className="px-3 py-3.5 text-right tabular-nums text-slate-700">{b.appointmentCount}</td>
                    <td className="px-3 py-3.5 text-right font-semibold tabular-nums text-emerald-600">{formatPrice(b.completedRevenue)}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" className="!px-3 !py-1.5" icon={Repeat} disabled={busyId === b.id} onClick={() => switchPlan(b)}>
                          {b.plan === 'pro' ? 'To Free' : 'To Pro'}
                        </Button>
                        <Button
                          variant={b.status === 'active' ? 'secondary' : 'primary'}
                          className={`!px-3 !py-1.5 ${b.status === 'active' ? 'hover:!border-rose-200 hover:!bg-rose-50 hover:!text-rose-600' : ''}`}
                          icon={b.status === 'active' ? Ban : CheckCircle2}
                          disabled={busyId === b.id}
                          onClick={() => toggleStatus(b)}
                        >
                          {b.status === 'active' ? 'Suspend' : 'Activate'}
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
        title="Suspend this business?"
        message={toSuspend ? `${toSuspend.name} will disappear from Explore, its booking page will be closed and its owner will see an "Account Suspended" notice. You can activate it again at any time.` : ''}
        confirmLabel="Suspend"
        loading={busyId !== null}
        onConfirm={() => patch(toSuspend, 'status', 'suspended', `${toSuspend.name} has been suspended.`)}
        onClose={() => setToSuspend(null)}
      />
    </>
  );
}
