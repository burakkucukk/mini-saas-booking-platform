import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BellRing, CalendarCheck, CalendarX, Compass, Heart, History, MapPin, ShieldCheck, Star } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../context/FavoritesContext';
import { useToast } from '../../context/ToastContext';
import SiteNavbar from '../../components/layout/SiteNavbar';
import FavoriteButton from '../../components/FavoriteButton';
import { Button, Card, ConfirmDialog, EmptyState, Skeleton, UserAvatar } from '../../components/ui';
import { categoryMeta } from '../../utils/categories';
import { formatClock, formatDateLong } from '../../utils/dates';
import { formatPrice } from '../../utils/format';
import { downloadIcs } from '../../utils/ics';
import { printReceipt } from '../../utils/receipt';
import ChangePasswordCard from '../../components/account/ChangePasswordCard';
import AppointmentCard from './AppointmentCard';
import RescheduleModal from './RescheduleModal';
import ReviewModal from './ReviewModal';

const TABS = [
  { id: 'upcoming', label: 'account.upcoming', icon: CalendarCheck },
  { id: 'past', label: 'account.past', icon: History },
  { id: 'favorites', label: 'account.favorites', icon: Heart },
  { id: 'waitlist', label: 'waitlist.tab', icon: BellRing },
  { id: 'security', label: 'account.security', icon: ShieldCheck },
];

const tabFromParam = (value) => (TABS.some((x) => x.id === value) ? value : 'upcoming');

function ListSkeleton() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4" aria-busy="true" aria-label={t('common.loading')}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-44 rounded-2xl" />
      ))}
    </div>
  );
}

function FavoriteCard({ business: b }) {
  const { t } = useTranslation();
  const meta = categoryMeta(b.category);
  const Icon = meta.icon;
  const accent = b.accentColor || '#4f46e5';
  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={`/book/${b.slug}`} aria-label={b.name} className="relative block h-32 overflow-hidden">
        {b.coverImageUrl ? (
          <img src={b.coverImageUrl} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${meta.gradient}`}>
            <Icon size={40} className="text-white/80" strokeWidth={1.5} />
          </div>
        )}
      </Link>
      <FavoriteButton business={b} className="absolute right-3 top-3" />
      <div className="p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{meta.label}</p>
        <h3 className="mt-0.5 truncate font-semibold tracking-tight text-slate-900">{b.name}</h3>
        {b.address && (
          <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-500">
            <MapPin size={14} className="mt-0.5 shrink-0" />
            <span className="line-clamp-1">{b.address}</span>
          </p>
        )}
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-sm text-slate-500">
            {b.reviewCount > 0 ? (
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                <Star size={13} className="fill-amber-400 text-amber-400" /> {b.avgRating.toFixed(1)} <span className="font-normal text-slate-400">({b.reviewCount})</span>
              </span>
            ) : (
              <span className="font-medium text-emerald-600">{t('explore.newBadge')}</span>
            )}
            {b.startingPrice != null && <span className="ml-2">{t('explore.fromLower')} {formatPrice(b.startingPrice)}</span>}
          </span>
          <Link to={`/book/${b.slug}`} style={{ backgroundColor: accent }} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110">
            {t('account.book')}
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function MyAppointmentsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { t } = useTranslation();
  const { isFavorite } = useFavorites();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState(() => tabFromParam(searchParams.get('tab')));
  const tabParam = searchParams.get('tab');
  useEffect(() => {
    if (tabParam) setTab(tabFromParam(tabParam));
  }, [tabParam]);
  const [appointments, setAppointments] = useState(null);
  const [favorites, setFavorites] = useState(null);
  const [waitlist, setWaitlist] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);
  const [reviewing, setReviewing] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [appts, favs, wait] = await Promise.all([api.get('/customer/appointments'), api.get('/customer/favorites'), api.get('/customer/waitlist')]);
      setAppointments(appts.data.appointments);
      setFavorites(favs.data.favorites);
      setWaitlist(wait.data.entries);
    } catch (err) {
      toast.error(parseError(err).message);
      setAppointments((prev) => prev ?? []);
      setFavorites((prev) => prev ?? []);
      setWaitlist((prev) => prev ?? []);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const list = appointments || [];
    const isUpcoming = (a) => a.status === 'confirmed' && new Date(a.endAt).getTime() > now;
    return {
      upcoming: list.filter(isUpcoming).sort((x, y) => new Date(x.startAt) - new Date(y.startAt)),
      past: list.filter((a) => !isUpcoming(a)).sort((x, y) => new Date(y.startAt) - new Date(x.startAt)),
    };
  }, [appointments]);

  const visibleFavorites = (favorites || []).filter((f) => isFavorite(f.id));

  const replace = (updated) => setAppointments((list) => list.map((a) => (a.id === updated.id ? updated : a)));

  const confirmCancel = async () => {
    setCancelBusy(true);
    try {
      const { data } = await api.patch(`/customer/appointments/${cancelling.id}/cancel`);
      replace(data.appointment);
      toast.success(t('account.cancelledToast'));
      setCancelling(null);
    } catch (err) {
      toast.error(parseError(err).message);
      setCancelling(null);
      load(); // the 2-hour window may have just closed: refresh the flags
    } finally {
      setCancelBusy(false);
    }
  };

  const leaveWaitlist = async (entry) => {
    try {
      await api.delete(`/customer/waitlist/${entry.id}`);
      setWaitlist((list) => list.filter((e) => e.id !== entry.id));
      toast.success(t('waitlist.left'));
    } catch (err) {
      toast.error(parseError(err).message);
    }
  };

  const counts = { upcoming: upcoming.length, past: past.length, favorites: visibleFavorites.length, waitlist: (waitlist || []).length };
  const loading = appointments === null;

  const emptyUpcoming = (
    <Card>
      <EmptyState
        icon={CalendarX}
        title={t('account.emptyUpcomingTitle')}
        description={t('account.emptyUpcomingHint')}
        action={
          <Link to="/" className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
            <Compass size={16} /> {t('account.exploreBusinesses')}
          </Link>
        }
      />
    </Card>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <SiteNavbar />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <header className="mb-6 flex items-center gap-4">
          <UserAvatar user={user} size="lg" />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight text-slate-900">{t('nav.myBookings')}</h1>
            <p className="truncate text-sm text-slate-500">
              {user.name} · {user.email}
            </p>
          </div>
        </header>

        <div role="tablist" aria-label={t('nav.myBookings')} className="mb-6 flex gap-1 overflow-x-auto rounded-xl bg-slate-200/60 p-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`flex shrink-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2.5 text-xs font-semibold sm:gap-2 sm:px-3 sm:text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icon size={16} /> {t(label)}
              {!loading && counts[id] !== undefined && <span className={`rounded-full px-1.5 text-xs ${tab === id ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-200 text-slate-500'}`}>{counts[id]}</span>}
            </button>
          ))}
        </div>

        {tab === 'security' ? (
          <ChangePasswordCard />
        ) : loading ? (
          <ListSkeleton />
        ) : tab === 'waitlist' ? (
          (waitlist || []).length === 0 ? (
            <Card>
              <EmptyState icon={BellRing} title={t('waitlist.emptyTitle')} description={t('waitlist.emptyHint')} />
            </Card>
          ) : (
            <ul className="space-y-3">
              {waitlist.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate text-sm font-semibold text-slate-900">{e.business.name}</p>
                    <p className="truncate text-sm text-slate-600">{e.service.title} · {e.staff ? e.staff.name : t('waitlist.anyStaff')}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatDateLong(e.targetDate)} ·{' '}
                      <span className={e.status === 'notified' ? 'font-semibold text-emerald-600' : ''}>{e.status === 'notified' ? t('waitlist.notified') : t('waitlist.waiting')}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Link to={`/book/${e.business.slug}`} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
                      {t('waitlist.bookNow')}
                    </Link>
                    <Button variant="secondary" onClick={() => leaveWaitlist(e)}>{t('waitlist.leaveShort')}</Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : tab === 'favorites' ? (
          visibleFavorites.length === 0 ? (
            <Card>
              <EmptyState icon={Heart} title={t('account.emptyFavoritesTitle')} description={t('account.emptyFavoritesHint')} action={<Link to="/" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">{t('account.exploreBusinesses')}</Link>} />
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {visibleFavorites.map((b) => (
                <div key={b.id} className="relative">
                  <FavoriteCard business={b} />
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-4">
            {(tab === 'upcoming' ? upcoming : past).length === 0
              ? tab === 'upcoming'
                ? emptyUpcoming
                : (
                  <Card>
                    <EmptyState icon={History} title={t('account.emptyPastTitle')} description={t('account.emptyPastHint')} />
                  </Card>
                )
              : (tab === 'upcoming' ? upcoming : past).map((a) => (
                  <AppointmentCard
                    key={a.id}
                    appointment={a}
                    upcoming={tab === 'upcoming'}
                    onCancel={setCancelling}
                    onReschedule={setRescheduling}
                    onReview={setReviewing}
                    onCalendar={(appt) => downloadIcs({ appointment: appt, business: appt.business })}
                    onReceipt={(appt) => printReceipt(appt, user)}
                  />
                ))}
            {tab === 'upcoming' && upcoming.length > 0 && (
              <p className="px-1 text-center text-xs text-slate-400">{t('account.policyNote')}</p>
            )}
          </div>
        )}
      </main>

      <ConfirmDialog
        open={Boolean(cancelling)}
        title={t('account.cancelTitle')}
        message={cancelling && t('account.cancelMessage', { service: cancelling.service.title, business: cancelling.business.name, date: formatDateLong(cancelling.date), time: formatClock(cancelling.startTime) })}
        confirmLabel={t('account.cancelConfirm')}
        loading={cancelBusy}
        onConfirm={confirmCancel}
        onClose={() => !cancelBusy && setCancelling(null)}
      />
      {rescheduling && (
        <RescheduleModal
          appointment={rescheduling}
          onClose={() => setRescheduling(null)}
          onDone={(updated) => {
            replace(updated);
            setRescheduling(null);
          }}
        />
      )}
      {reviewing && (
        <ReviewModal
          appointment={reviewing}
          onClose={() => setReviewing(null)}
          onDone={(id) => {
            setAppointments((list) => list.map((a) => (a.id === id ? { ...a, hasReview: true } : a)));
            setReviewing(null);
          }}
        />
      )}
    </div>
  );
}
