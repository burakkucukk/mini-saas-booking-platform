import { Copy, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { bookingUrl } from '../../utils/format';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers/contexts without the async clipboard API.
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  }
}

/** Shows the business's public booking URL with a one-click "Copy Booking Link" button. */
export default function BookingLink({ compact = false }) {
  const { business } = useAuth();
  const toast = useToast();
  const { t } = useTranslation();
  const url = bookingUrl(business.slug);

  const handleCopy = async () => {
    if (await copyText(url)) toast.success(t('layout.linkCopied'));
    else toast.error(t('layout.linkCopyFailed'));
  };

  return (
    <div className={compact ? '' : 'rounded-xl bg-slate-800/60 p-3'}>
      <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-400">{t('layout.yourBookingPage')}</p>
      <p className="mb-2.5 truncate rounded-md bg-slate-900/60 px-2.5 py-1.5 font-mono text-xs text-slate-300" title={url}>
        /book/{business.slug}
      </p>
      <div className="flex gap-2">
        <button
          onClick={handleCopy}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
        >
          <Copy size={14} /> {t('layout.copyBookingLink')}
        </button>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          aria-label={t('layout.openBookingPage')}
          className="flex items-center justify-center rounded-lg bg-slate-700 px-2.5 text-slate-200 transition hover:bg-slate-600"
        >
          <ExternalLink size={14} />
        </a>
      </div>
    </div>
  );
}
