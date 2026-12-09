import { BadgeCheck, CornerDownRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar, UserAvatar } from '../ui';
import { formatDate } from '../../utils/dates';
import { Stars } from './Stars';

/** Average + 5..1 star distribution bars. `summary` = { avgRating, reviewCount, distribution }. */
export function RatingSummary({ summary }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="text-center sm:w-36 sm:shrink-0">
        <p className="text-5xl font-bold tracking-tight text-slate-900">{summary.avgRating.toFixed(1)}</p>
        <Stars value={summary.avgRating} size={18} className="mt-1.5" />
        <p className="mt-1 text-xs text-slate-500">
          {t(summary.reviewCount === 1 ? 'reviews.verifiedCountOne' : 'reviews.verifiedCountMany', { count: summary.reviewCount })}
        </p>
      </div>
      <ul className="flex-1 space-y-1.5" aria-label={t('reviews.distribution')}>
        {[5, 4, 3, 2, 1].map((star) => {
          const count = summary.distribution[star] || 0;
          const pct = summary.reviewCount ? (count / summary.reviewCount) * 100 : 0;
          return (
            <li key={star} className="flex items-center gap-3 text-xs text-slate-500">
              <span className="w-6 shrink-0 font-medium text-slate-700">{star} ★</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
              </span>
              <span className="w-6 shrink-0 text-right tabular-nums">{count}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A single review. `footer` renders under the owner's response (used for the reply editor on the dashboard). */
export function ReviewItem({ review: r, footer }) {
  const { t } = useTranslation();
  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        {r.avatarUrl ? <UserAvatar user={{ name: r.customerName, id: r.id, avatarUrl: r.avatarUrl }} size="md" /> : <Avatar name={r.customerName} seed={r.customerName} size="md" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold text-slate-900">{r.customerName}</span>
            {r.verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                <BadgeCheck size={12} /> {t('reviews.verified')}
              </span>
            )}
            <span className="text-xs text-slate-400">{formatDate(r.createdAt)}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <Stars value={r.rating} size={14} />
            {r.serviceTitle && <span className="text-xs text-slate-500">· {r.serviceTitle}</span>}
          </div>
          {r.comment && <p className="mt-2 text-sm leading-relaxed text-slate-700">{r.comment}</p>}

          {r.ownerReply && (
            <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <CornerDownRight size={13} className="text-slate-400" /> {t('reviews.ownerResponse')}
                {r.ownerRepliedAt && <span className="font-normal text-slate-400">· {formatDate(r.ownerRepliedAt)}</span>}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{r.ownerReply}</p>
            </div>
          )}
          {footer}
        </div>
      </div>
    </li>
  );
}
