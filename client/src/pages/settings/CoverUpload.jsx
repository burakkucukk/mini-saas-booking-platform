import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 3 * 1024 * 1024;

/** Drag-and-drop (or click) cover photo uploader. Uploads immediately via onUpload(file). */
export default function CoverUpload({ url, uploading, onUpload, onRemove, onInvalid }) {
  const { t } = useTranslation();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (!file) return;
    if (!ALLOWED.includes(file.type)) return onInvalid(t('settings.invalidType'));
    if (file.size > MAX_BYTES) return onInvalid(t('settings.tooLarge'));
    onUpload(file);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label={t('settings.uploadCover')}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), inputRef.current?.click())}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`group relative flex h-44 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
          dragging ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 bg-slate-50 hover:border-indigo-400 hover:bg-indigo-50/40'
        }`}
      >
        {url ? (
          <>
            <img src={url} alt={t('settings.currentCover')} className="h-full w-full object-cover" />
            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/50 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
              <span className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-slate-800">
                <ImagePlus size={16} /> {t('settings.replacePhoto')}
              </span>
            </div>
          </>
        ) : (
          <div className="px-4 text-center">
            <span className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
              <UploadCloud size={22} />
            </span>
            <p className="text-sm font-semibold text-slate-700">{t('settings.dragDrop')}</p>
            <p className="mt-0.5 text-xs text-slate-500">{t('settings.fileHint')}</p>
          </div>
        )}
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 backdrop-blur-sm">
            <Loader2 size={24} className="animate-spin text-indigo-600" />
          </div>
        )}
        <input ref={inputRef} type="file" accept={ALLOWED.join(',')} className="sr-only" tabIndex={-1} onChange={(e) => (handleFiles(e.target.files), (e.target.value = ''))} />
      </div>
      {url && (
        <button
          type="button"
          onClick={onRemove}
          disabled={uploading}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
        >
          <Trash2 size={14} /> {t('settings.removeCover')}
        </button>
      )}
    </div>
  );
}
