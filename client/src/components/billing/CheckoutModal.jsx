import { useEffect, useState } from 'react';
import { CreditCard, Lock, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal } from '../ui';
import { DEMO_CARD, detectBrand, formatCardNumber, formatExpiry, validateCard } from '../../utils/card';

const EMPTY = { name: '', number: '', expiry: '', cvc: '' };
const PROCESSING_MS = 900;

/**
 * Stripe-style simulated checkout for the Pro plan. The full card number and CVC stay in this component;
 * `onPay` only receives the cardholder name, brand and last 4 digits. It should reject when the upgrade fails.
 */
export default function CheckoutModal({ open, onClose, onPay, priceLabel }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(EMPTY);
      setErrors({});
      setProcessing(false);
    }
  }, [open]);

  const brand = detectBrand(form.number);
  const set = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };
  const close = () => !processing && onClose();

  const submit = async (e) => {
    e.preventDefault();
    const found = validateCard(form);
    if (Object.keys(found).length) return setErrors(found);
    setProcessing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, PROCESSING_MS));
      await onPay({ cardholderName: form.name.trim(), cardBrand: brand, cardLast4: form.number.replace(/\D/g, '').slice(-4) });
    } catch {
      setProcessing(false); // the caller already showed the error toast; keep the form open
    }
    return undefined;
  };

  return (
    <Modal open={open} onClose={close} title={t('checkout.title')}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          <Sparkles size={14} className="shrink-0" /> {t('checkout.sandbox')}
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{t('checkout.orderSummary')}</p>
          <div className="mt-2 flex items-baseline justify-between gap-3">
            <span className="text-sm font-semibold text-slate-900">{t('billing.proMonthly')}</span>
            <span className="text-sm font-semibold tabular-nums text-slate-900">{priceLabel} {t('checkout.perMonth')}</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <CreditCard size={16} className="text-slate-400" /> {t('checkout.paymentDetails')}
          </h3>
          <button
            type="button"
            onClick={() => {
              setForm(DEMO_CARD);
              setErrors({});
            }}
            className="rounded text-xs font-semibold text-indigo-600 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {t('checkout.fillDemo')}
          </button>
        </div>

        <Input label={t('checkout.cardholder')} autoComplete="cc-name" placeholder={t('checkout.cardholderPlaceholder')} value={form.name} error={errors.name} onChange={(e) => set('name', e.target.value)} />

        <div className="relative">
          <Input
            label={t('checkout.cardNumber')}
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="1234 5678 9012 3456"
            className="pr-24 tabular-nums"
            value={form.number}
            error={errors.number}
            onChange={(e) => set('number', formatCardNumber(e.target.value))}
          />
          {brand && (
            <span className="pointer-events-none absolute right-3 top-[34px] rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{brand}</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input label={t('checkout.expiry')} inputMode="numeric" autoComplete="cc-exp" placeholder={t('checkout.expiryPlaceholder')} className="tabular-nums" value={form.expiry} error={errors.expiry} onChange={(e) => set('expiry', formatExpiry(e.target.value))} />
          <Input label={t('checkout.cvc')} inputMode="numeric" autoComplete="cc-csc" placeholder="123" maxLength={4} className="tabular-nums" value={form.cvc} error={errors.cvc} onChange={(e) => set('cvc', e.target.value.replace(/\D/g, '').slice(0, 4))} />
        </div>

        <Button type="submit" className="w-full py-3" loading={processing}>
          {processing ? t('checkout.processing') : t('checkout.pay', { price: priceLabel })}
        </Button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <Lock size={12} /> {t('checkout.demoNote')}
        </p>
      </form>
    </Modal>
  );
}
