import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, BellRing, CalendarCheck, CalendarClock, CalendarPlus, CalendarX, CheckCheck, MessageCircle, Star, X } from 'lucide-react';
import api from '../../api/client';
import { timeAgo } from '../../utils/dates';
import formatNotification from '../../i18n/formatNotification';
import { Skeleton } from '../ui';

const POLL_MS = 30000;

const TYPE_STYLES = {
  booking_created: { icon: CalendarPlus, tone: 'bg-indigo-50 text-indigo-600' },
  booking_cancelled: { icon: CalendarX, tone: 'bg-rose-50 text-rose-600' },
  booking_rescheduled: { icon: CalendarClock, tone: 'bg-amber-50 text-amber-600' },
  booking_status_changed: { icon: CalendarCheck, tone: 'bg-emerald-50 text-emerald-600' },
  review_received: { icon: Star, tone: 'bg-amber-50 text-amber-500' },
  waitlist_slot_opened: { icon: BellRing, tone: 'bg-indigo-50 text-indigo-600' },
  review_replied: { icon: MessageCircle, tone: 'bg-sky-50 text-sky-600' },
};
const FALLBACK_STYLE = { icon: Bell, tone: 'bg-slate-100 text-slate-500' };

const badgeText = (n) => (n > 9 ? '9+' : String(n));

function NotificationRow({ item, onOpen, onDelete }) {
  const { t, i18n } = useTranslation(); // re-renders on language change
  const { icon: Icon, tone } = TYPE_STYLES[item.type] || FALLBACK_STYLE;
  const { title, message } = formatNotification(item, t, i18n.language);
  return (
    <li className={`group relative ${item.isRead ? '' : 'bg-indigo-50/40'}`}>
      <button
        onClick={() => onOpen(item)}
        className="flex w-full items-start gap-3 px-4 py-3 pr-10 text-left transition hover:bg-slate-50 focus:outline-none focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
      >
        <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
          <Icon size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={`truncate text-sm ${item.isRead ? 'font-medium text-slate-700' : 'font-semibold text-slate-900'}`}>{title}</span>
            {!item.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-500" aria-label={t('notifications.unread')} />}
          </span>
          <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-slate-500">{message}</span>
          <span className="mt-1 block text-xs text-slate-400">{timeAgo(item.createdAt)}</span>
        </span>
      </button>
      <button
        onClick={() => onDelete(item)}
        aria-label={t('notifications.delete')}
        title={t('common.delete')}
        className="absolute right-2 top-2.5 rounded-md p-1.5 text-slate-300 opacity-100 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
      >
        <X size={14} />
      </button>
    </li>
  );
}

/** Bell + popover inbox, shared by the business dashboard and the public / customer navbar. */
/** Older notifications stored plain links; point them at the right section/tab too. */
function deepLink({ type, title, link }) {
  if (type === 'review_replied' && /^\/book\/[^#?]+$/.test(link)) return `${link}#reviews`;
  if (type === 'booking_status_changed' && title === 'Visit completed' && link === '/my-appointments') return '/my-appointments?tab=past';
  return link;
}

export default function NotificationBell({ align = 'right' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications', { params: { limit: 20, unreadOnly: filter === 'unread' } });
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // A failed refresh is silent: the bell keeps showing the last known state.
    } finally {
      setLoading(false);
    }
  }, [filter]);

  // Light polling every 30 s + refresh when the tab regains focus (no WebSockets needed).
  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    window.addEventListener('focus', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => rootRef.current && !rootRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open) load();
    setOpen((o) => !o);
  };

  const openItem = (item) => {
    setOpen(false);
    if (!item.isRead) {
      setItems((list) => list.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      api.patch(`/notifications/${item.id}/read`).catch(load);
    }
    if (item.link) navigate(deepLink(item));
  };

  const deleteItem = (item) => {
    setItems((list) => list.filter((n) => n.id !== item.id));
    if (!item.isRead) setUnreadCount((c) => Math.max(0, c - 1));
    api.delete(`/notifications/${item.id}`).catch(load);
  };

  const markAllRead = () => {
    setItems((list) => list.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    api.patch('/notifications/read-all').then(load, load);
  };

  const visible = filter === 'unread' ? items.filter((n) => !n.isRead) : items;

  return (
    <div ref={rootRef} className="relative">
      <button
        onClick={toggle}
        aria-label={unreadCount ? t('notifications.bellUnread', { count: unreadCount }) : t('notifications.title')}
        aria-haspopup="true"
        aria-expanded={open}
        className={`relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${open ? 'bg-slate-100' : ''}`}
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
            {badgeText(unreadCount)}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`fixed inset-x-3 top-[4.25rem] z-[1100] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/10 sm:absolute sm:inset-x-auto sm:top-full sm:mt-2 sm:w-[24rem] ${
            align === 'left' ? 'sm:left-0' : 'sm:right-0'
          }`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">{t('notifications.title')}</h2>
            <button
              onClick={markAllRead}
              disabled={unreadCount === 0}
              className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:text-slate-300 disabled:hover:bg-transparent"
            >
              <CheckCheck size={14} /> {t('notifications.markAllRead')}
            </button>
          </div>

          <div className="flex gap-1 border-b border-slate-100 px-3 py-2" role="tablist" aria-label={t('notifications.filter')}>
            {[
              ['all', t('notifications.all')],
              ['unread', unreadCount ? t('notifications.unreadCount', { count: unreadCount }) : t('notifications.unreadTab')],
            ].map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={filter === key}
                onClick={() => {
                  setLoading(true);
                  setFilter(key);
                }}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  filter === key ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="max-h-[min(28rem,70vh)] overflow-y-auto">
            {loading ? (
              <ul className="divide-y divide-slate-50" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="flex gap-3 px-4 py-3">
                    <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-1/3" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-12" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : visible.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-12 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CheckCheck size={24} />
                </span>
                <p className="text-sm font-semibold text-slate-900">{t('notifications.caughtUp')}</p>
                <p className="mt-1 text-xs text-slate-500">{t('notifications.caughtUpHint')}</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-50">
                {visible.map((item) => (
                  <NotificationRow key={item.id} item={item} onOpen={openItem} onDelete={deleteItem} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
