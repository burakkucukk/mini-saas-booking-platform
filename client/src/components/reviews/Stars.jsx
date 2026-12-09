import { Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Read-only star rating (rounded to the nearest whole star). */
export function Stars({ value, size = 16, className = '' }) {
  const { t } = useTranslation();
  const rounded = Math.round(value || 0);
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} role="img" aria-label={t('reviews.starsOutOf', { value })}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= rounded ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'} />
      ))}
    </span>
  );
}

/** Interactive 1-5 star picker (radio group, keyboard friendly). */
export function StarPicker({ value, onChange, size = 32 }) {
  const { t } = useTranslation();
  return (
    <div role="radiogroup" aria-label={t('reviews.rating')} className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={t(n === 1 ? 'reviews.starCountOne' : 'reviews.starCountMany', { count: n })}
          onClick={() => onChange(n)}
          className="rounded-md p-0.5 transition hover:scale-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <Star size={size} className={n <= value ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'} />
        </button>
      ))}
    </div>
  );
}
