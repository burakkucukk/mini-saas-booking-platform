import { useTranslation } from 'react-i18next';
import { CalendarClock, History, Phone, StickyNote, Wallet } from 'lucide-react';
import { Avatar, Skeleton } from '../../components/ui';
import StatusBadge from '../../components/appointments/StatusBadge';
import { formatClock, formatDate, formatDateShort } from '../../utils/dates';
import { formatPrice } from '../../utils/format';
import { formatMobile } from '../../utils/phone';

function Counter({ label, value, hint, tone }) {
  const tones = { slate: 'text-slate-900', emerald: 'text-emerald-600', rose: 'text-rose-600' };
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-3 text-center">
      <p className={`text-2xl font-bold ${tones[tone]}`}>{value}</p>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      {hint && <p className="mt-0.5 text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

function InfoRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <Icon size={16} className="shrink-0 text-slate-400" />
      <span className="text-sm text-slate-500">{label}</span>
      <span className="ml-auto text-right text-sm font-semibold text-slate-900">{children}</span>
    </div>
  );
}

/** Customer summary + chronological appointment history. `history` is null while loading. */
export default function CustomerDetail({ customer: c, history }) {
  const { t } = useTranslation();
  const dayLabel = (a) => `${formatDateShort(a.date)}, ${a.date.slice(0, 4)}`;
  return (
    <div>
      <div className="flex items-center gap-4">
        <Avatar name={c.name} seed={c.phone} size="lg" />
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-slate-900">{c.name}</h2>
          <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline">
            <Phone size={14} />
            {formatMobile(c.phone)}
          </a>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2.5">
        <Counter label={t('customers.total')} value={c.totalAppointments} tone="slate" />
        <Counter label={t('status.completed')} value={c.completedCount} tone="emerald" />
        <Counter label={t('status.cancelled')} value={c.cancelledCount + c.noShowCount} hint={t('customers.cancelledHint', { cancelled: c.cancelledCount, noShow: c.noShowCount })} tone="rose" />
      </div>

      <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200/80 px-4">
        <InfoRow icon={Wallet} label={t('customers.totalSpent')}>
          <span className="text-emerald-600">{formatPrice(c.totalSpent)}</span>
        </InfoRow>
        <InfoRow icon={CalendarClock} label={t('customers.nextBooking')}>
          {c.nextBooking ? formatDate(c.nextBooking) : <span className="font-medium text-slate-400">{t('customers.noneScheduled')}</span>}
        </InfoRow>
        <InfoRow icon={History} label={t('customers.lastVisit')}>
          {c.lastVisit ? formatDate(c.lastVisit) : <span className="font-medium text-slate-400">{t('customers.noVisits')}</span>}
        </InfoRow>
      </div>

      <h3 className="mb-3 mt-6 text-sm font-semibold text-slate-900">{t('customers.history')}</h3>
      {history === null ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : (
        <ol className="relative space-y-3 border-l border-slate-200 pl-5">
          {history.map((a) => (
            <li key={a.id} className="relative">
              <span className="absolute -left-[1.62rem] top-4 h-2.5 w-2.5 rounded-full border-2 border-white bg-slate-300 ring-1 ring-slate-200" />
              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{a.service.title}</p>
                    <p className="text-xs text-slate-500">
                      {dayLabel(a)} · {formatClock(a.startTime)} · {a.staff.name}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={a.status} />
                    <span className="text-xs font-semibold text-slate-700">{formatPrice(a.priceSnapshot)}</span>
                  </div>
                </div>
                {a.businessNotes && (
                  <p className="mt-2.5 flex gap-2 rounded-lg bg-amber-50/70 px-2.5 py-2 text-xs text-amber-900">
                    <StickyNote size={14} className="mt-0.5 shrink-0" />
                    <span className="whitespace-pre-wrap">{a.businessNotes}</span>
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
