import { Star } from 'lucide-react';

/** Read-only star rating (rounded to the nearest whole star). */
export function Stars({ value, size = 16, className = '' }) {
  const rounded = Math.round(value || 0);
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= rounded ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'} />
      ))}
    </span>
  );
}

/** Interactive 1-5 star picker (radio group, keyboard friendly). */
export function StarPicker({ value, onChange, size = 32 }) {
  return (
    <div role="radiogroup" aria-label="Rating" className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange(n)}
          className="rounded-md p-0.5 transition hover:scale-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <Star size={size} className={n <= value ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'} />
        </button>
      ))}
    </div>
  );
}
