import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BellOff, BellRing } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button, Card } from '../ui';

/** Shown under "no available times": opt in / out of a "tell me if a slot opens" notification for that day. */
export default function WaitlistCard({ slug, service, staffId, date, hasSlots = false }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { pathname, search } = useLocation();
  const { isAuthenticated, isCustomer } = useAuth();
  const [entry, setEntry] = useState(null);
  const [busy, setBusy] = useState(false);

  // Look up an existing active entry for this business / service / day.
  useEffect(() => {
    setEntry(null);
    if (!isCustomer) return undefined;
    let cancelled = false;
    api
      .get('/customer/waitlist')
      .then((res) => {
        if (cancelled) return;
        setEntry(res.data.entries.find((e) => e.status === 'active' && e.business.slug === slug && e.service.id === service.id && e.targetDate === date) || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isCustomer, slug, service.id, date]);

  const join = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/customer/waitlist', { slug, serviceId: service.id, staffId: staffId === 'any' ? null : staffId, date });
      setEntry(data.entry);
      toast.success(t('waitlist.joined'));
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    setBusy(true);
    try {
      await api.delete(`/customer/waitlist/${entry.id}`);
      setEntry(null);
      toast.success(t('waitlist.left'));
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className={`mt-3 border-indigo-100 bg-indigo-50/50 ${hasSlots ? 'p-3 sm:p-4' : 'p-4'}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
          {entry ? <BellRing size={18} aria-hidden="true" /> : <BellOff size={18} aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{entry ? t('waitlist.activeTitle') : hasSlots ? t('waitlist.titleSlots') : t('waitlist.title')}</p>
          <p className="mt-0.5 text-sm text-slate-600">
            {!isAuthenticated ? t('waitlist.loginHint') : !isCustomer ? t('waitlist.customerOnly') : entry ? t('waitlist.activeHint') : hasSlots ? t('waitlist.hintSlots') : t('waitlist.hint')}
          </p>
          <div className="mt-3">
            {!isAuthenticated ? (
              <Link to={`/login?redirect=${encodeURIComponent(pathname + search)}`} className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
                {t('waitlist.loginCta')}
              </Link>
            ) : isCustomer ? (
              <Button variant={entry ? 'secondary' : 'primary'} loading={busy} onClick={entry ? leave : join}>
                {entry ? t('waitlist.leave') : t('waitlist.join')}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </Card>
  );
}
