import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Briefcase, Check, Crown, Receipt, Users } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, Skeleton } from '../../components/ui';
import CheckoutModal from '../../components/billing/CheckoutModal';
import InvoiceReceiptModal from '../../components/billing/InvoiceReceiptModal';
import { currencyFormatter } from '../../utils/format';
import { currentLocale } from '../../i18n';

const formatInvoiceDate = (iso) => new Date(iso).toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric', year: 'numeric' });
const formatInvoiceAmount = (cents, currency = 'TRY') => new Intl.NumberFormat(currentLocale(), { style: 'currency', currency }).format(cents / 100);

function UsageMeter({ icon: Icon, label, used, limit }) {
  const { t } = useTranslation();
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
        aria-label={t('billing.usageAria', { label })}
        aria-valuemin={0}
        aria-valuemax={unlimited ? undefined : limit}
        aria-valuenow={used}
      >
        <div className={`h-full rounded-full transition-all duration-500 ${unlimited ? 'bg-emerald-400' : tone}`} style={{ width: unlimited ? '100%' : `${ratio * 100}%`, opacity: unlimited ? 0.35 : 1 }} />
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{unlimited ? t('billing.unlimited') : full ? t('billing.limitReached') : t('billing.left', { count: limit - used })}</p>
    </div>
  );
}

function PlanCard({ plan, current, busy, onSelect }) {
  const { t } = useTranslation();
  const isPro = plan.id === 'pro';
  return (
    <Card className={`relative flex flex-col p-6 ${isPro ? 'border-indigo-200 ring-1 ring-indigo-200/70' : 'border-slate-200/80'}`}>
      {isPro && (
        <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
          <Crown size={12} /> {t('billing.mostPopular')}
        </span>
      )}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-slate-900">{t(`plans.${plan.id}`, { defaultValue: plan.name })}</h3>
        {current && <Badge tone="emerald">{t('billing.currentPlan')}</Badge>}
      </div>
      <p className="mt-3 flex items-baseline gap-1">
        <span className="text-4xl font-bold tracking-tight text-slate-900">{currencyFormatter(plan.currency || 'TRY', 0).format(plan.priceCents / 100).replace(/ /g, ' ')}</span>
        <span className="text-sm text-slate-500">{t('billing.perMonth')}</span>
      </p>
      <ul className="mt-5 flex-1 space-y-2.5">
        {plan.features.map((f, i) => (
          <li key={f} className="flex items-start gap-2.5 text-sm text-slate-600">
            <Check size={16} className="mt-0.5 shrink-0 text-emerald-500" /> {t(`billing.features.${plan.id}.${i}`, { defaultValue: f })}
          </li>
        ))}
      </ul>
      <div className="mt-6">
        {current ? (
          <Button variant="secondary" className="w-full" disabled>
            {t('billing.youreOn', { plan: t(`plans.${plan.id}`, { defaultValue: plan.name }) })}
          </Button>
        ) : (
          <Button variant={isPro ? 'primary' : 'secondary'} className="w-full" loading={busy} onClick={() => onSelect(plan.id)}>
            {isPro ? t('billing.upgrade') : t('billing.downgrade')}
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
  const { t } = useTranslation();
  const { business, updateBusiness } = useAuth();
  const [billing, setBilling] = useState(null);
  const [pending, setPending] = useState(null); // plan being applied (button spinner)
  const [confirmDowngrade, setConfirmDowngrade] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [receipt, setReceipt] = useState(null);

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

  const applyResult = (data) => {
    setBilling(data);
    updateBusiness({ plan: data.plan });
  };

  const downgrade = async () => {
    setSaving(true);
    try {
      applyResult((await api.post('/business/billing/plan', { plan: 'free' })).data);
      toast.success(t('billing.nowFree'));
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setSaving(false);
      setPending(null);
      setConfirmDowngrade(false);
    }
  };

  // Called by the checkout modal after its simulated processing delay; rethrows so the modal stays open on failure.
  const pay = async (card) => {
    try {
      applyResult((await api.post('/business/billing/plan', { plan: 'pro', ...card })).data);
      setCheckoutOpen(false);
      toast.success(t('billing.paymentSuccess'));
    } catch (err) {
      toast.error(parseError(err).message);
      throw err;
    }
  };

  // Upgrading opens the demo checkout; downgrading asks for confirmation first.
  const select = (plan) => (plan === 'free' ? setConfirmDowngrade(true) : setCheckoutOpen(true));

  return (
    <>
      <PageHeader title={t('billing.title')} description={t('billing.description')} />

      {!billing ? (
        <PageSkeleton />
      ) : (
        <div className="space-y-6">
          <Card className="border-slate-200/80 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{t('billing.currentUsage')}</h2>
                <p className="text-sm text-slate-500">{t('billing.usageDescription', { plan: billing.plan === 'pro' ? t('plans.pro') : t('plans.free') })}</p>
              </div>
              <Badge tone={billing.plan === 'pro' ? 'indigo' : 'slate'}>{billing.plan === 'pro' ? t('plans.pro') : t('plans.free')}</Badge>
            </div>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <UsageMeter icon={Users} label={t('nav.staff')} used={billing.usage.staffUsed} limit={billing.usage.staffLimit} />
              <UsageMeter icon={Briefcase} label={t('nav.services')} used={billing.usage.servicesUsed} limit={billing.usage.servicesLimit} />
            </div>
          </Card>

          <div className="grid gap-5 pt-2 md:grid-cols-2">
            {billing.plans.map((plan) => (
              <PlanCard key={plan.id} plan={plan} current={plan.id === billing.plan} busy={saving && pending === plan.id} onSelect={select} />
            ))}
          </div>

          <Card className="overflow-hidden border-slate-200/80">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">{t('billing.invoiceHistory')}</h2>
            </div>
            {billing.invoices.length === 0 ? (
              <EmptyState icon={Receipt} title={t('billing.noInvoicesTitle')} description={t('billing.noInvoicesHint')} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/70 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-6 py-3 font-medium">{t('billing.invoice')}</th>
                      <th className="px-6 py-3 font-medium">{t('booking.date')}</th>
                      <th className="hidden px-6 py-3 font-medium md:table-cell">{t('invoiceReceipt.description')}</th>
                      <th className="hidden px-6 py-3 font-medium sm:table-cell">{t('billing.card')}</th>
                      <th className="px-6 py-3 text-right font-medium">{t('billing.amount')}</th>
                      <th className="px-6 py-3 font-medium">{t('invoiceReceipt.status')}</th>
                      <th className="px-6 py-3 text-right font-medium">
                        <span className="sr-only">{t('receipt.title')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {billing.invoices.map((inv) => (
                      <tr key={inv.id} className="transition hover:bg-slate-50/60">
                        <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs font-medium text-slate-700">{inv.invoiceNumber}</td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-slate-600">{formatInvoiceDate(inv.paidAt)}</td>
                        <td className="hidden px-6 py-3.5 text-slate-600 md:table-cell">{inv.description === 'Pro Plan (Monthly)' ? t('billing.proMonthly') : inv.description}</td>
                        <td className="hidden whitespace-nowrap px-6 py-3.5 text-slate-600 sm:table-cell">{inv.cardBrand ? `${inv.cardBrand} •••• ${inv.cardLast4}` : '—'}</td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-right font-semibold tabular-nums text-slate-900">{formatInvoiceAmount(inv.amountCents, inv.currency)}</td>
                        <td className="px-6 py-3.5">
                          <Badge tone="emerald">{t('billing.paid')}</Badge>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <Button variant="ghost" icon={Receipt} className="px-2.5 py-1.5" onClick={() => setReceipt(inv)}>
                            {t('receipt.title')}
                          </Button>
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

      <CheckoutModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} onPay={pay} priceLabel={formatInvoiceAmount(billing?.plans.find((p) => p.id === 'pro')?.priceCents ?? 99000)} />
      <InvoiceReceiptModal invoice={receipt} businessName={business.name} onClose={() => setReceipt(null)} />

      <ConfirmDialog
        open={confirmDowngrade}
        title={t('billing.downgradeTitle')}
        message={t('billing.downgradeMessage')}
        confirmLabel={t('billing.downgradeConfirm')}
        loading={saving}
        onConfirm={() => {
          setPending('free');
          downgrade();
        }}
        onClose={() => setConfirmDowngrade(false)}
      />
    </>
  );
}
