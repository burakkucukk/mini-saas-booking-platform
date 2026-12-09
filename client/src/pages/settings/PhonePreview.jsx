import { Briefcase, ChevronRight, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDuration, formatPrice } from '../../utils/format';
import BookingHero from '../../components/booking/BookingHero';

/** iPhone-style frame that renders the customer-facing booking header live from the unsaved form values. */
export default function PhonePreview({ business, services }) {
  const { t } = useTranslation();
  const accent = business.accentColor;
  const items = services?.length
    ? services.slice(0, 3).map((s) => ({ title: s.title, meta: formatDuration(s.durationMin), price: formatPrice(Number(s.price)) }))
    : [
        { title: t('settings.sampleService'), meta: formatDuration(30), price: formatPrice(250) },
        { title: t('settings.anotherService'), meta: formatDuration(60), price: formatPrice(400) },
      ];

  return (
    <div className="mx-auto w-[300px] shrink-0" aria-label={t('settings.livePreviewAria')}>
      <div className="relative rounded-[2.75rem] bg-slate-900 p-2.5 shadow-2xl shadow-slate-900/25 ring-1 ring-slate-700">
        <span aria-hidden="true" className="absolute -left-[3px] top-24 h-10 w-[3px] rounded-l bg-slate-700" />
        <span aria-hidden="true" className="absolute -right-[3px] top-32 h-16 w-[3px] rounded-r bg-slate-700" />
        <div className="relative h-[590px] overflow-hidden rounded-[2.25rem] bg-slate-50">
          {/* Dynamic island + status bar */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-8 items-center justify-between px-6 text-[10px] font-semibold text-white">
            <span className="drop-shadow">9:41</span>
            <span aria-hidden="true" className="absolute left-1/2 top-2 h-4 w-16 -translate-x-1/2 rounded-full bg-slate-900" />
            <span className="drop-shadow">100%</span>
          </div>

          <div className="h-full overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <BookingHero business={business} preview />

            <div className="px-4 pb-6 pt-1">
              <div className="mb-3 flex gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="h-1 flex-1 rounded-full" style={{ backgroundColor: i === 0 ? accent : '#e2e8f0' }} />
                ))}
              </div>
              <p className="text-sm font-bold text-slate-900">{t('booking.selectService')}</p>
              <ul className="mt-2.5 space-y-2">
                {items.map((s, i) => (
                  <li
                    key={s.title + i}
                    className="flex items-center gap-2.5 rounded-xl border bg-white p-2.5"
                    style={i === 0 ? { borderColor: accent, boxShadow: `0 0 0 1px ${accent}` } : { borderColor: '#e2e8f0' }}
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ backgroundColor: `color-mix(in srgb, ${accent} 12%, white)`, color: accent }}
                    >
                      <Briefcase size={14} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-slate-900">{s.title}</span>
                      <span className="flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock size={10} /> {s.meta}
                      </span>
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-600">{s.price}</span>
                    <ChevronRight size={12} className="text-slate-300" />
                  </li>
                ))}
              </ul>
              <button type="button" tabIndex={-1} className="mt-4 h-10 w-full rounded-lg text-xs font-semibold text-white shadow-sm" style={{ backgroundColor: accent }}>
                {t('common.continue')}
              </button>
            </div>
          </div>
          <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1/2 z-20 h-1 w-24 -translate-x-1/2 rounded-full bg-slate-900/70" />
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-slate-400">{t('settings.livePreview')}</p>
    </div>
  );
}
