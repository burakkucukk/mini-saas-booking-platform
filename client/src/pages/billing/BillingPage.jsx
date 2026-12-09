import { useCallback, useEffect, useState } from 'react';
import { Briefcase, Check, Crown, Receipt, Users } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, Skeleton } from '../../components/ui';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const formatInvoiceDate = (str) => new Date(`${str}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const usdExact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function UsageMeter({ icon: Icon, label, used, limit }) {
  const unlimited = limit === null;
  const ratio = unlimited ? 0 : Math.min(1, used / limit);
  const full = !unlimited && used >= limit;
  const tone = full ? 'bg-amber-500' : 'bg-indigo-500';

  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 font-medium text-slate-700">
          <Icon size={16} className="text-slate-400" /> {label}
        </span>
        <span className="font-semibold tabular-nums text-slate-900">
          {used} / {unlimited ? '∞' : limit}
        </span>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label={`${label} usage`}
        aria-valuemin={0}
        aria-valuemax={unlimited ? undefined : limit}
        aria-valuenow={used}
      >
        <div className={`h-full rounded-full transition-all duration-500 ${unlimited ? 'bg-emerald-400' : tone}`} style={{ width: unlimited ? '100%' : `${ratio * 100}%`, opacity: unlimited ? 0.35 : 1 }} />
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{unlimited ? 'Unlimited on your plan' : full ? 'Limit reached — upgrade to add more' : `${limit - used} left on your plan`}</p>
    </div>
  );
}

function PlanCard({ plan, current, busy, onSelect }) {
  const isPro = plan.id === 'pro';
  return (
    <Card className={`relative flex flex-col p-6 ${isPro ? 'border-indigo-200 ring-1 ring-indigo-200/70' : 'border-slate-200/80'}`}>
      {isPro && (
        <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
          <Crown size={12} /> Most popular
        </span>
      )}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900">{plan.name}</h3>
        {current && <Badge tone="emerald">Current plan</Badge>}
      </div>
      <p className="mt-3 flex items-baseline gap-1">
        <span className="text-4xl font-bold tracking-tight text-slate-900">{usd.format(plan.priceUsd)}</span>
        <span className="text-sm text-slate-500">/mo</span>
      </p>
      <ul className="mt-5 flex-1 space-y-2.5">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
            <Check size={16} className="mt-0.5 shrink-0 text-emerald-500" /> {f}
          </li>
        ))}
      </ul>
      <div className="mt-6">
        {current ? (
          <Button variant="secondary" className="w-full" disabled>
            You're on {plan.name}
          </Button>
        ) : (
          <Button variant={isPro ? 'primary' : 'secondary'} className="w-full" loading={busy} onClick={() => onSelect(plan.id)}>
            {isPro ? 'Upgrade to Pro (Demo)' : 'Downgrade to Free'}
          </Button>
        )}
      </div>
    </Card>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <Card className="space-y-5 p-6">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export default function BillingPage() {
  const toast = useToast();
  const { updateBusiness } = useAuth();
  const [billing, setBilling] = useState(null);
  const [pending, setPending] = useState(null); // plan being applied (button spinner)
  const [confirmDowngrade, setConfirmDowngrade] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setBilling((await api.get('/business/billing')).data);
    } catch (err) {
      toast.error(parseError(err).message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const changePlan = async (plan) => {
    setSaving(true);
    try {
      const { data } = await api.post('/business/billing/plan', { plan });
      setBilling(data);
      updateBusiness({ plan: data.plan });
      toast.success(data.plan === 'pro' ? 'You are now on the Pro plan. Enjoy unlimited staff and services!' : 'You are now on the Free plan.');
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setSaving(false);
      setPending(null);
      setConfirmDowngrade(false);
    }
  };

  // Upgrading is one click; downgrading asks for confirmation first.
  const select = (plan) => {
    if (plan === 'free') return setConfirmDowngrade(true);
    setPending(plan);
    return changePlan(plan);
  };

  return (
    <>
      <PageHeader title="Plans & Billing" description="Your subscription, live usage and invoices. Billing is a demo: no real payment is taken." />

      {!billing ? (
        <PageSkeleton />
      ) : (
        <div className="space-y-6">
          <Card className="border-slate-200/80 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Current usage</h2>
                <p className="text-sm text-slate-500">Active staff members and services on your {billing.plan === 'pro' ? 'Pro' : 'Free'} plan.</p>
              </div>
              <Badge tone={billing.plan === 'pro' ? 'indigo' : 'slate'}>{billing.plan === 'pro' ? 'Pro' : 'Free'}</Badge>
            </div>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <UsageMeter icon={Users} label="Staff" used={billing.usage.staffUsed} limit={billing.usage.staffLimit} />
              <UsageMeter icon={Briefcase} label="Services" used={billing.usage.servicesUsed} limit={billing.usage.servicesLimit} />
            </div>
          </Card>

          <div className="grid gap-5 pt-2 md:grid-cols-2">
            {billing.plans.map((plan) => (
              <PlanCard key={plan.id} plan={plan} current={plan.id === billing.plan} busy={saving && pending === plan.id} onSelect={select} />
            ))}
          </div>

          <Card className="overflow-hidden border-slate-200/80">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Invoice history</h2>
            </div>
            {billing.invoices.length === 0 ? (
              <EmptyState icon={Receipt} title="No invoices yet" description="Invoices appear here once you upgrade to the Pro plan." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-6 py-3 font-medium">Invoice</th>
                      <th className="px-6 py-3 font-medium">Date</th>
                      <th className="hidden px-6 py-3 font-medium sm:table-cell">Description</th>
                      <th className="px-6 py-3 text-right font-medium">Amount</th>
                      <th className="px-6 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {billing.invoices.map((inv) => (
                      <tr key={inv.id} className="transition hover:bg-slate-50/60">
                        <td className="px-6 py-3.5 font-mono text-xs font-medium text-slate-700">{inv.id}</td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-slate-600">{formatInvoiceDate(inv.issuedAt)}</td>
                        <td className="hidden px-6 py-3.5 text-slate-600 sm:table-cell">{inv.description}</td>
                        <td className="px-6 py-3.5 text-right font-semibold tabular-nums text-slate-900">{usdExact.format(inv.amountUsd)}</td>
                        <td className="px-6 py-3.5">
                          <Badge tone="emerald">Paid</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={confirmDowngrade}
        title="Downgrade to Free?"
        message="Your account will be limited to 2 active staff members and 5 services. If you currently use more, remove the extras first."
        confirmLabel="Downgrade"
        loading={saving}
        onConfirm={() => {
          setPending('free');
          changePlan('free');
        }}
        onClose={() => setConfirmDowngrade(false)}
      />
    </>
  );
}
