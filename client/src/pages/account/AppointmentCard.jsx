import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarClock, CalendarPlus, Clock, Info, MapPin, Receipt, Repeat, Star, Store, User, XCircle } from 'lucide-react';
import { Button } from '../../components/ui';
import StatusBadge from '../../components/appointments/StatusBadge';
import { formatClock, formatDateLong } from '../../utils/dates';
import { formatDuration, formatPrice } from '../../utils/format';

/** One appointment of the customer portal with every action the status and the 2-hour rule allow. */
export default function AppointmentCard({ appointment: a, upcoming, onCancel, onReschedule, onReview, onCalendar, onReceipt }) {
  const { t } = useTranslation();
  const RULE_TEXT = t('account.ruleText');
  const accent = a.business.accentColor || '#4f46e5';
  const locked = upcoming && a.status === 'confirmed' && !a.canCancel;
  const bookAgain = `/book/${a.business.slug}?serviceId=${a.service.id}&staffId=${a.staff.id}`;

  return (
    <article className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft transition hover:shadow-md ${a.status === 'cancelled' ? 'opacity-90' : ''}`}>
      <div className="flex gap-4 p-4 sm:p-5">
        <Link to={`/book/${a.business.slug}`} aria-hidden="true" tabIndex={-1} className="hidden h-24 w-24 shrink-0 overflow-hidden rounded-xl sm:block">
          {a.business.coverImageUrl ? (
            <img src={a.business.coverImageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center" style={{ backgroundImage: `linear-gradient(135deg, ${accent}, color-mix(in srgb, ${accent} 55%, #1e1b4b))` }}>
              <Store size={30} className="text-white/70" />
            </div>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <Link to={`/book/${a.business.slug}`} className="block truncate text-base font-semibold tracking-tight text-slate-900 hover:text-indigo-600">
                {a.business.name}
              </Link>
              <p className="truncate text-sm text-slate-600">{a.service.title}</p>
            </div>
            <StatusBadge status={a.status} />
          </div>

          <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm text-slate-600 sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <CalendarClock size={15} className="shrink-0 text-slate-400" />
              <dt className="sr-only">{t('account.when')}</dt>
              <dd>
                {formatDateLong(a.date)} · {formatClock(a.startTime)}
              </dd>
            </div>
            <div className="flex items-center gap-2">
              <Clock size={15} className="shrink-0 text-slate-400" />
              <dt className="sr-only">{t('booking.duration')}</dt>
              <dd>{formatDuration(a.service.durationMin)}</dd>
            </div>
            <div className="flex items-center gap-2">
              <User size={15} className="shrink-0 text-slate-400" />
              <dt className="sr-only">{t('booking.specialist')}</dt>
              <dd>{a.staff.name}</dd>
            </div>
            {a.business.address && (
              <div className="flex items-start gap-2">
                <MapPin size={15} className="mt-0.5 shrink-0 text-slate-400" />
                <dt className="sr-only">{t('account.address')}</dt>
                <dd className="line-clamp-1">{a.business.address}</dd>
              </div>
            )}
          </dl>
        </div>

        <p className="hidden shrink-0 self-start text-lg font-bold text-emerald-600 sm:block">{formatPrice(a.priceSnapshot)}</p>
      </div>

      {locked && (
        <p className="mx-4 mb-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 sm:mx-5" id={`rule-${a.id}`}>
          <Info size={14} className="mt-0.5 shrink-0" /> {RULE_TEXT}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-3 sm:px-5">
        <span className="mr-auto text-base font-bold text-emerald-600 sm:hidden">{formatPrice(a.priceSnapshot)}</span>

        {upcoming && a.status === 'confirmed' && (
          <>
            <Button variant="secondary" icon={CalendarPlus} className="px-3 py-2" onClick={() => onCalendar(a)}>
              {t('account.addToCalendar')}
            </Button>
            <Button variant="secondary" icon={CalendarClock} className="px-3 py-2" disabled={!a.canReschedule} title={a.canReschedule ? t('account.pickNewTime') : RULE_TEXT} aria-describedby={locked ? `rule-${a.id}` : undefined} onClick={() => onReschedule(a)}>
              {t('account.reschedule')}
            </Button>
            <Button variant="secondary" icon={XCircle} className="px-3 py-2 text-rose-600 hover:bg-rose-50" disabled={!a.canCancel} title={a.canCancel ? t('account.cancelThis') : RULE_TEXT} aria-describedby={locked ? `rule-${a.id}` : undefined} onClick={() => onCancel(a)}>
              {t('common.cancel')}
            </Button>
          </>
        )}

        {a.status === 'completed' && (
          <>
            <Link
              to={bookAgain}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              <Repeat size={16} /> {t('account.bookAgain')}
            </Link>
            {!a.hasReview && (
              <Button variant="secondary" icon={Star} className="px-3 py-2" onClick={() => onReview(a)}>
                {t('account.leaveReview')}
              </Button>
            )}
            {a.hasReview && (
              <span className="inline-flex items-center gap-1 px-1 text-xs font-medium text-slate-500">
                <Star size={13} className="fill-amber-400 text-amber-400" /> {t('account.reviewed')}
              </span>
            )}
          </>
        )}

        <Button variant="ghost" icon={Receipt} className="ml-auto px-3 py-2 sm:ml-0" onClick={() => onReceipt(a)}>
          {t('account.downloadReceipt')}
        </Button>
      </div>
    </article>
  );
}
