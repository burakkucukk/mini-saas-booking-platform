import { ArrowLeft, CalendarCheck, MapPin, Navigation, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BusinessGalleryCarousel from './BusinessGalleryCarousel';
import FavoriteButton from '../FavoriteButton';
import { categoryMeta } from '../../utils/categories';
import { formatMobile } from '../../utils/phone';

const mapsUrl = (b) => `https://www.openstreetmap.org/?mlat=${b.latitude}&mlon=${b.longitude}#map=16/${b.latitude}/${b.longitude}`;

/**
 * Storefront header of the public booking page. Also rendered inside the live phone preview
 * (`preview` disables links and tightens spacing), so both always look identical.
 */
export default function BookingHero({ business, preview = false }) {
  const { t } = useTranslation();
  const accent = business?.accentColor || '#4f46e5';
  const meta = business ? categoryMeta(business.category) : null;
  const CategoryIcon = meta?.icon;
  // Gallery photos when present; a legacy single cover (or the settings preview) becomes a one-photo gallery.
  const photos = business?.photos?.length ? business.photos : business?.coverImageUrl ? [{ id: 'cover', imageUrl: business.coverImageUrl }] : [];
  const hasLocation = business && business.latitude != null && business.longitude != null;

  return (
    <header className="bg-white">
      <div className={preview ? 'relative' : 'mx-auto max-w-3xl px-4 pt-6'}>
       <div className="relative">
        <div className={`relative overflow-hidden ${preview ? 'h-36' : 'h-60 rounded-2xl shadow-sm sm:h-80'}`} style={{ backgroundColor: accent }}>
          <BusinessGalleryCarousel
            photos={photos}
            alt={t('booking.coverAlt', { name: business?.name })}
            preview={preview}
            fallback={
              <div
                className="relative h-full w-full"
                style={{ backgroundImage: `linear-gradient(135deg, ${accent}, color-mix(in srgb, ${accent} 55%, #1e1b4b))` }}
              >
                <div aria-hidden="true" className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
                {CategoryIcon && <CategoryIcon aria-hidden="true" className="absolute bottom-4 right-5 text-white/20" size={preview ? 64 : 96} strokeWidth={1.25} />}
              </div>
            }
          />
        </div>

        {!preview && (
          <Link
            to="/"
            className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-sm backdrop-blur transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ArrowLeft size={16} /> {t('booking.backToExplore')}
          </Link>
        )}
        {!preview && business?.id && <FavoriteButton business={business} className="absolute right-3 top-3" />}
        {preview && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-800 shadow-sm">
            <ArrowLeft size={12} /> {t('booking.backToExplore')}
          </span>
        )}
       </div>
      </div>

      <div className={`mx-auto ${preview ? 'max-w-xl px-4 pb-4' : 'max-w-3xl px-4 pb-5'}`}>
        <div className={`flex items-end gap-3.5 ${preview ? '-mt-7' : 'mt-4'}`}>
          <span
            className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg ring-4 ring-white"
            style={{ backgroundColor: accent }}
          >
            {CategoryIcon ? <CategoryIcon size={24} /> : <CalendarCheck size={24} />}
          </span>
          <div className="min-w-0 pb-0.5">
            {business ? (
              <>
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider"
                  style={{ backgroundColor: `color-mix(in srgb, ${accent} 12%, white)`, color: accent }}
                >
                  {meta.label}
                </span>
                <h1 className={`mt-1 truncate font-bold tracking-tight text-slate-900 ${preview ? 'text-base' : 'text-xl'}`}>{business.name || t('booking.yourBusinessName')}</h1>
              </>
            ) : (
              <div className="h-6 w-48 animate-pulse rounded-lg bg-slate-200" />
            )}
          </div>
        </div>

        {business?.bio && <p className={`mt-3 leading-relaxed text-slate-600 ${preview ? 'text-xs' : 'text-sm'}`}>{business.bio}</p>}

        {business && (business.address || business.phone || hasLocation) && (
          <ul className={`mt-3 space-y-1.5 text-slate-600 ${preview ? 'text-xs' : 'text-sm'}`}>
            {business.address && (
              <li className="flex items-start gap-2">
                <MapPin size={preview ? 13 : 15} className="mt-0.5 shrink-0" style={{ color: accent }} />
                <span>{business.address}</span>
              </li>
            )}
            {business.phone && (
              <li className="flex items-center gap-2">
                <Phone size={preview ? 13 : 15} className="shrink-0" style={{ color: accent }} />
                <span>{formatMobile(business.phone)}</span>
              </li>
            )}
            {hasLocation && (
              <li className="flex items-center gap-2">
                <Navigation size={preview ? 13 : 15} className="shrink-0" style={{ color: accent }} />
                {preview ? (
                  <span>{t('booking.mapPinned')}</span>
                ) : (
                  <a href={mapsUrl(business)} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline" style={{ color: accent }}>
                    {t('booking.viewOnMap')}
                  </a>
                )}
              </li>
            )}
          </ul>
        )}
      </div>
    </header>
  );
}
