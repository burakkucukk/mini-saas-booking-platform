import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, GripVertical, Loader2, Star, Trash2, UploadCloud } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 3 * 1024 * 1024;
export const MAX_PHOTOS = 6;

/** Business photo gallery manager: multi-upload (max 6), drag & drop / arrow reordering, "Set as Cover" and "Remove" per photo. */
export default function PhotoGalleryManager({ photos, busy, onUpload, onSetCover, onReorder, onRemove, onInvalid }) {
  const { t } = useTranslation();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const full = photos.length >= MAX_PHOTOS;
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);

  const move = (from, to) => {
    if (busy || from === to || to < 0 || to >= photos.length) return;
    const next = [...photos];
    next.splice(to, 0, next.splice(from, 1)[0]);
    onReorder(next);
  };
  const endDrag = () => (setDragId(null), setOverId(null));
  const handleDrop = (e, targetId) => {
    e.preventDefault();
    const from = photos.findIndex((p) => p.id === dragId);
    const to = photos.findIndex((p) => p.id === targetId);
    endDrag();
    if (from >= 0 && to >= 0) move(from, to);
  };

  const handleFiles = (list) => {
    const files = Array.from(list || []);
    if (files.length === 0) return;
    if (files.some((f) => !ALLOWED.includes(f.type))) return onInvalid(t('settings.invalidType'));
    if (files.some((f) => f.size > MAX_BYTES)) return onInvalid(t('settings.tooLarge'));
    if (photos.length + files.length > MAX_PHOTOS) return onInvalid(t('errors.codes.GALLERY_LIMIT_REACHED'));
    onUpload(files);
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-700">
          {t('settings.galleryTitle')} <span className="ml-1 font-normal tabular-nums text-slate-400">{photos.length} / {MAX_PHOTOS}</span>
        </p>
        <button
          type="button"
          disabled={full || busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />} {t('settings.uploadPhotos')}
        </button>
        <input ref={inputRef} type="file" multiple accept={ALLOWED.join(',')} className="sr-only" tabIndex={-1} onChange={(e) => (handleFiles(e.target.files), (e.target.value = ''))} />
      </div>

      {photos.length === 0 ? (
        <div
          onDragOver={(e) => (e.preventDefault(), setDragging(true))}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => (e.preventDefault(), setDragging(false), handleFiles(e.dataTransfer.files))}
          className={`flex h-40 flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition ${dragging ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 bg-slate-50'}`}
        >
          <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
            <Camera size={22} />
          </span>
          <p className="text-sm font-semibold text-slate-700">{t('settings.galleryEmpty')}</p>
          <p className="mt-0.5 text-xs text-slate-500">{t('settings.fileHint')}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p, i) => (
            <li
              key={p.id}
              draggable={!busy}
              onDragStart={(e) => (e.dataTransfer.effectAllowed = 'move', e.dataTransfer.setData('text/plain', String(p.id)), setDragId(p.id))}
              onDragOver={(e) => { if (dragId !== null) { e.preventDefault(); setOverId(p.id); } }}
              onDragLeave={() => setOverId((cur) => (cur === p.id ? null : cur))}
              onDrop={(e) => handleDrop(e, p.id)}
              onDragEnd={endDrag}
              className={`overflow-hidden rounded-xl border bg-white shadow-sm transition ${dragId === p.id ? 'opacity-40' : ''} ${overId === p.id && dragId !== p.id ? 'border-indigo-500 ring-2 ring-indigo-300' : 'border-slate-200/80'}`}
            >
              <div className="relative aspect-[4/3] bg-slate-100">
                <img src={p.imageUrl} alt={t('settings.photoAlt', { n: i + 1 })} loading="lazy" className="h-full w-full object-cover" />
                <span title={t('settings.dragToReorder')} className="absolute right-2 top-2 flex h-7 w-7 cursor-grab items-center justify-center rounded-lg bg-white/90 text-slate-500 shadow ring-1 ring-slate-200/80 active:cursor-grabbing">
                  <GripVertical size={15} aria-hidden="true" />
                </span>
                {i === 0 && (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow">
                    <Star size={11} className="fill-white" /> {t('settings.coverBadge')}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 p-1.5">
                {i === 0 ? (
                  <span className="px-2 text-xs text-slate-400">{t('settings.coverBadge')}</span>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onSetCover(p.id)}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-50"
                  >
                    {t('settings.setAsCover')}
                  </button>
                )}
                <span className="flex items-center">
                  <button
                    type="button"
                    disabled={busy || i === 0}
                    onClick={() => move(i, i - 1)}
                    aria-label={t('settings.movePhotoEarlier', { n: i + 1 })}
                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowLeft size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={busy || i === photos.length - 1}
                    onClick={() => move(i, i + 1)}
                    aria-label={t('settings.movePhotoLater', { n: i + 1 })}
                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-30"
                  >
                    <ArrowRight size={14} />
                  </button>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onRemove(p.id)}
                  aria-label={t('settings.removePhotoAria', { n: i + 1 })}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 size={13} /> {t('settings.removePhoto')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-slate-500">{full ? t('settings.galleryFull', { max: MAX_PHOTOS }) : t('settings.galleryHint', { max: MAX_PHOTOS })}{photos.length > 1 && ` ${t('settings.reorderHint')}`}</p>
    </div>
  );
}
