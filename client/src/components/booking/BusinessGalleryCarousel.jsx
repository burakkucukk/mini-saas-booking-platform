import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const SWIPE_PX = 40;

/** Left / right swipe detection for touch screens. Returns handlers to spread on the swipeable element. */
function useSwipe(onPrev, onNext) {
  const start = useRef(null);
  return {
    onTouchStart: (e) => {
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    onTouchEnd: (e) => {
      if (!start.current) return;
      const dx = e.changedTouches[0].clientX - start.current.x;
      const dy = e.changedTouches[0].clientY - start.current.y;
      start.current = null;
      if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) (dx < 0 ? onNext : onPrev)();
    },
  };
}

function NavArrow({ side, onClick, label, large = false }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`absolute top-1/2 z-10 flex -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md backdrop-blur transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
        side === 'left' ? 'left-3' : 'right-3'
      } ${large ? 'h-12 w-12' : 'h-9 w-9'}`}
    >
      <Icon size={large ? 24 : 18} />
    </button>
  );
}

/** Full-screen photo viewer: dark backdrop, arrows, counter, closes on backdrop click or Esc. */
function Lightbox({ photos, index, onIndex, onClose, alt }) {
  const { t } = useTranslation();
  const closeRef = useRef(null);
  const count = photos.length;
  const prev = useCallback(() => onIndex((index - 1 + count) % count), [index, count, onIndex]);
  const next = useCallback(() => onIndex((index + 1) % count), [index, count, onIndex]);
  const swipe = useSwipe(prev, next);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose, prev, next]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('booking.galleryDialog')} onClick={onClose} {...swipe} className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/95 p-4">
      <button
        ref={closeRef}
        type="button"
        aria-label={t('booking.galleryClose')}
        onClick={onClose}
        className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <X size={22} />
      </button>
      <span className="absolute left-4 top-5 rounded-full bg-white/10 px-3 py-1 text-sm font-medium tabular-nums text-white">
        {index + 1} / {count}
      </span>
      <img src={photos[index].imageUrl} alt={`${alt} ${index + 1}`} onClick={(e) => e.stopPropagation()} className="max-h-[88vh] max-w-full rounded-lg object-contain shadow-2xl" />
      {count > 1 && (
        <>
          <NavArrow side="left" large label={t('booking.galleryPrev')} onClick={prev} />
          <NavArrow side="right" large label={t('booking.galleryNext')} onClick={next} />
        </>
      )}
    </div>,
    document.body
  );
}

/**
 * Swipeable photo carousel with dots, a `1 / n` counter and a full-screen lightbox.
 * `fallback` renders when the business has no photos. `preview` (settings phone preview) disables the lightbox.
 */
export default function BusinessGalleryCarousel({ photos, alt, fallback, preview = false }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(() => new Set());
  const count = photos.length;
  const current = Math.min(index, Math.max(count - 1, 0));

  const go = useCallback((i) => setIndex(((i % count) + count) % count), [count]);
  const prev = () => go(current - 1);
  const next = () => go(current + 1);
  const swipe = useSwipe(prev, next);

  // Keep the index valid when photos are removed or reordered.
  useEffect(() => setIndex((i) => Math.min(i, Math.max(count - 1, 0))), [count]);
  useEffect(() => setIndex(0), [photos[0]?.id]);

  if (count === 0) return fallback;

  const onKeyDown = (e) => {
    if (count < 2) return;
    if (e.key === 'ArrowLeft') (e.preventDefault(), prev());
    else if (e.key === 'ArrowRight') (e.preventDefault(), next());
  };

  return (
    <div
      className="group relative h-full w-full touch-pan-y select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      tabIndex={0}
      role="group"
      aria-roledescription="carousel"
      aria-label={alt}
      onKeyDown={onKeyDown}
      {...swipe}
    >
      <div className="flex h-full transition-transform duration-300 ease-out" style={{ transform: `translateX(-${current * 100}%)` }}>
        {photos.map((p, i) => (
          <button
            key={p.id}
            type="button"
            disabled={preview}
            tabIndex={-1}
            aria-label={t('booking.galleryOpen', { n: i + 1 })}
            onClick={() => setOpen(true)}
            className="relative h-full w-full shrink-0 cursor-zoom-in disabled:cursor-default"
          >
            {failed.has(p.id) ? (
              fallback
            ) : (
              <img
                src={p.imageUrl}
                alt={`${alt} ${i + 1}`}
                loading={i === 0 ? 'eager' : 'lazy'}
                draggable={false}
                onError={() => setFailed((f) => new Set(f).add(p.id))}
                className="h-full w-full object-cover"
              />
            )}
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/45 via-transparent to-slate-900/20" />

      {count > 1 && (
        <>
          <NavArrow side="left" label={t('booking.galleryPrev')} onClick={prev} />
          <NavArrow side="right" label={t('booking.galleryNext')} onClick={next} />
          <span className="absolute bottom-3 right-3 z-10 rounded-full bg-slate-900/60 px-2.5 py-1 text-xs font-semibold tabular-nums text-white backdrop-blur">
            {current + 1} / {count}
          </span>
          <div className="absolute inset-x-0 bottom-3.5 z-10 flex justify-center gap-1.5">
            {photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-label={t('booking.galleryGoTo', { n: i + 1 })}
                aria-current={i === current}
                onClick={() => go(i)}
                className={`h-1.5 rounded-full transition-all ${i === current ? 'w-5 bg-white' : 'w-1.5 bg-white/60 hover:bg-white/90'}`}
              />
            ))}
          </div>
        </>
      )}

      {open && <Lightbox photos={photos} index={current} onIndex={setIndex} onClose={() => setOpen(false)} alt={alt} />}
    </div>
  );
}
