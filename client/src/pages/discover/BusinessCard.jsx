import { Link } from 'react-router-dom';
import { Camera, MapPin, Navigation, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import CoverImage from '../../components/CoverImage';
import FavoriteButton from '../../components/FavoriteButton';
import { categoryMeta } from '../../utils/categories';
import { currencyFormatter } from '../../utils/format';

export default function BusinessCard({ business: b }) {
  const { t } = useTranslation();
  const meta = categoryMeta(b.category);
  const Icon = meta.icon;
  const accent = b.accentColor || '#4f46e5';

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={`/book/${b.slug}`} tabIndex={-1} aria-hidden="true" className="relative block h-40 overflow-hidden">
        <CoverImage
          src={b.coverImageUrl}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          fallback={
            <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${meta.gradient}`}>
              <Icon size={52} className="text-white/80" strokeWidth={1.5} />
            </div>
          }
        />
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-slate-900/40 via-transparent to-slate-900/20" />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-sm">
          <Icon size={12} style={{ color: meta.pin }} /> {meta.label}
        </span>
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-sm">
          {b.reviewCount > 0 ? (
            <>
              <Star size={12} className="fill-amber-400 text-amber-400" /> {b.avgRating.toFixed(1)}
              <span className="font-normal text-slate-400">({b.reviewCount})</span>
            </>
          ) : (
            <span className="text-emerald-600">{t('explore.newBadge')}</span>
          )}
        </span>
        {b.photoCount > 1 && (
          <span
            title={t('explore.photoCount', { count: b.photoCount })}
            aria-label={t('explore.photoCount', { count: b.photoCount })}
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-slate-900/55 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white backdrop-blur"
          >
            <Camera size={11} /> {b.photoCount}
          </span>
        )}
      </Link>

      <FavoriteButton business={b} className="absolute right-3 top-14" />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 text-base font-semibold leading-snug tracking-tight text-slate-900">{b.name}</h3>
          {b.distanceKm != null && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
              <Navigation size={11} /> {t('explore.kmAway', { distance: b.distanceKm })}
            </span>
          )}
        </div>
        {b.address && (
          <p className="mt-1.5 flex items-start gap-1.5 text-sm text-slate-500">
            <MapPin size={14} className="mt-0.5 shrink-0" />
            <span className="line-clamp-2">{b.address}</span>
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <div className="text-sm">
            {b.startingPrice != null ? (
              <span className="text-slate-500">
                {t('explore.from')} <span className="font-semibold text-emerald-600">{currencyFormatter('TRY', 0).format(b.startingPrice).replace(/\u00a0/g, ' ')}</span>
              </span>
            ) : (
              <span className="text-slate-400">{t('explore.noServicesYet')}</span>
            )}
            {b.serviceCount > 0 && <span className="ml-1.5 text-xs text-slate-400">· {t(b.serviceCount === 1 ? 'explore.serviceCountOne' : 'explore.serviceCountMany', { count: b.serviceCount })}</span>}
          </div>
          <Link
            to={`/book/${b.slug}`}
            style={{ backgroundColor: accent }}
            className="rounded-lg px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            {t('explore.bookAppointment')}
          </Link>
        </div>
      </div>
    </article>
  );
}
