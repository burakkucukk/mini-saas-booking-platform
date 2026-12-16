import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BellRing } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Card, Skeleton } from '../../components/ui';
import { formatDateShort, timeAgo } from '../../utils/dates';

/** Customers waiting for a slot to open, from today on. */
export default function WaitlistOverviewCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .get('/business/waitlist')
      .then((res) => setData(res.data))
      .catch((err) => {
        setFailed(true);
        toast.error(parseError(err).message);
      });
  }, [toast]);

  if (failed) return null;

  return (
    <Card className="mt-6 overflow-hidden border-slate-200/80">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <h2 className="flex min-w-0 items-center gap-2 font-semibold text-slate-900">
          <BellRing size={18} className="shrink-0 text-indigo-600" aria-hidden="true" />
          <span className="truncate">{t('dashboard.waitlistTitle')}</span>
        </h2>
        {data && <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-sm font-semibold text-indigo-700">{data.total}</span>}
      </div>
      {!data ? (
        <div className="p-5">
          <Skeleton className="h-10 w-full" />
        </div>
      ) : data.total === 0 ? (
        <p className="px-5 py-4 text-sm text-slate-500">{t('dashboard.waitlistEmpty')}</p>
      ) : (
        <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
          {data.entries.map((e) => (
            <li key={e.id} className="flex items-center gap-4 px-5 py-3">
              <p className="w-16 shrink-0 text-center text-sm font-semibold text-slate-900">{formatDateShort(e.targetDate)}</p>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{e.customerName}</p>
                <p className="truncate text-xs text-slate-500">
                  {e.serviceTitle} · {e.staffName || t('waitlist.anyStaff')}
                </p>
              </div>
              <span className="shrink-0 text-xs text-slate-400">{timeAgo(e.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
