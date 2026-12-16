import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  CalendarPlus,
  CalendarX,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Sparkles,
  Store,
} from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import SiteNavbar from '../../components/layout/SiteNavbar';
import ReviewsSection from '../../components/booking/ReviewsSection';
import WaitlistCard from '../../components/booking/WaitlistCard';
import { Avatar, Button, Card, EmptyState, Input, Skeleton } from '../../components/ui';
import { formatDuration, formatPrice } from '../../utils/format';
import BookingHero from '../../components/booking/BookingHero';
import { phoneError, formatMobile, normalizeMobile } from '../../utils/phone';
import { currentLocale } from '../../i18n';
import { downloadIcs } from '../../utils/ics';

const STEPS = ['booking.steps.service', 'booking.steps.dateTime', 'booking.steps.details', 'booking.steps.confirmation'];
const DAYS_AHEAD = 14;
const ANY = 'any';

const pad = (n) => String(n).padStart(2, '0');
const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseLocal = (str) => {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const formatLongDate = (str) =>
  parseLocal(str).toLocaleDateString(currentLocale(), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const formatTime = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(currentLocale(), { hour: 'numeric', minute: '2-digit' });
};

const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2';

function ProgressBar({ step }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('booking.progress')} className="mb-6">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
        {t('booking.stepOf', { current: step + 1, total: STEPS.length })} · {t(STEPS[step])}
      </p>
      <ol className="flex gap-1.5">
        {STEPS.map((label, i) => (
          <li
            key={label}
            aria-current={i === step ? 'step' : undefined}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= step ? 'bg-indigo-600' : 'bg-slate-200'}`}
          >
            <span className="sr-only">{t(label)}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function ServiceStep({ services, selected, onSelect }) {
  const { t } = useTranslation();
  if (!services.length) {
    return (
      <Card>
        <EmptyState icon={Briefcase} title={t('booking.noServicesTitle')} description={t('booking.noServicesHint')} />
      </Card>
    );
  }
  return (
    <ul className="space-y-3">
      {services.map((s) => (
        <li key={s.id}>
          <button
            type="button"
            onClick={() => onSelect(s)}
            aria-pressed={selected?.id === s.id}
            className={`group flex min-h-[76px] w-full items-center gap-4 rounded-2xl border bg-white p-4 text-left shadow-soft transition active:scale-[0.99] ${focusRing} ${
              selected?.id === s.id ? 'border-indigo-500 ring-1 ring-indigo-500' : 'border-slate-200/80 hover:border-indigo-300 hover:shadow-md'
            }`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition group-hover:bg-indigo-100">
              <Briefcase size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-slate-900">{s.title}</span>
              <span className="mt-0.5 flex items-center gap-1 text-sm text-slate-500">
                <Clock size={14} /> {formatDuration(s.durationMin)}
              </span>
            </span>
            <span className="font-semibold text-emerald-600">{formatPrice(s.price)}</span>
            <ChevronRight size={18} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-400" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function StaffPicker({ staff, value, onChange }) {
  const { t } = useTranslation();
  const options = [{ id: ANY, name: t('booking.anyAvailable'), title: t('booking.anyAvailableHint') }, ...staff];
  return (
    <fieldset className="mb-6">
      <legend className="mb-3 text-sm font-semibold text-slate-700">{t('booking.whoToBook')}</legend>
      <div className="space-y-2">
        {options.map((o) => {
          const selected = value === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(o.id)}
              className={`flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl border bg-white px-4 py-2.5 text-left transition active:scale-[0.99] ${focusRing} ${
                selected ? 'border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500' : 'border-slate-200/80 hover:border-indigo-300'
              }`}
            >
              {o.id === ANY ? (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white">
                  <Sparkles size={18} />
                </span>
              ) : (
                <Avatar name={o.name} seed={o.id} size="md" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900">
                  {o.id === ANY ? t('booking.anyFastest') : o.name}
                </span>
                {o.title && <span className="block truncate text-xs text-slate-500">{o.id === ANY ? t('booking.anyAssign') : o.title}</span>}
              </span>
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                  selected ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300'
                }`}
              >
                {selected && <Check size={12} strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function DateTimeStep({ slug, service, staff, staffId, onStaff, date, time, onDate, onTime, refreshKey, onSlotsLoaded, conflict }) {
  const { t, i18n } = useTranslation();
  const [slots, setSlots] = useState(null);
  const timesRef = useRef(null);

  // After a 409 the user lands here: bring the time picker (and its alert) into view instead of the page top.
  useEffect(() => {
    if (conflict) timesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [conflict]);
  const days = useMemo(() => {
    const start = new Date();
    return Array.from({ length: DAYS_AHEAD }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      return { str: toDateStr(d), weekday: d.toLocaleDateString(currentLocale(), { weekday: 'short' }), day: d.getDate(), month: d.toLocaleDateString(currentLocale(), { month: 'short' }) };
    });
  }, [i18n.language]);

  useEffect(() => {
    let cancelled = false;
    setSlots(null);
    api
      .get(`/public/${slug}/slots`, { params: { date, serviceId: service.id, staffId } })
      .then((res) => !cancelled && setSlots(res.data.slots))
      .catch((err) => {
        if (cancelled) return;
        setSlots([]);
        onSlotsLoaded(parseError(err).message);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, service.id, staffId, date, refreshKey, onSlotsLoaded]);

  return (
    <div>
      {staff.length > 1 && <StaffPicker staff={staff} value={staffId} onChange={onStaff} />}

      <h2 className="mb-3 text-sm font-semibold text-slate-700">{t('booking.pickDate')}</h2>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2" role="listbox" aria-label={t('booking.date')}>
        {days.map((d) => (
          <button
            key={d.str}
            type="button"
            role="option"
            aria-selected={d.str === date}
            onClick={() => onDate(d.str)}
            className={`flex h-[76px] w-16 shrink-0 flex-col items-center justify-center rounded-2xl border text-center transition active:scale-95 ${focusRing} ${
              d.str === date ? 'border-indigo-600 bg-indigo-600 text-white shadow-md shadow-indigo-600/20' : 'border-slate-200/80 bg-white text-slate-700 hover:border-indigo-300'
            }`}
          >
            <span className="text-xs font-medium opacity-80">{d.weekday}</span>
            <span className="text-xl font-bold leading-tight">{d.day}</span>
            <span className="text-[11px] opacity-80">{d.month}</span>
          </button>
        ))}
      </div>

      <div ref={timesRef} className="scroll-mt-24" />
      {conflict && (
        <div role="alert" className="mb-4 mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-amber-900">{t('booking.conflictTitle')}</p>
            <p className="mt-0.5 text-sm text-amber-800/90">{t('booking.conflictHint')}</p>
          </div>
        </div>
      )}
      <h2 className={`mb-3 text-sm font-semibold text-slate-700 ${conflict ? '' : 'mt-6'}`}>{t('booking.availableTimes')} · {formatLongDate(date)}</h2>
      {slots === null ? (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : slots.length === 0 ? (
        <Card className="border-slate-200/80">
          <EmptyState icon={CalendarX} title={t('booking.noTimesTitle')} description={t('booking.noTimesHint')} />
        </Card>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4" role="listbox" aria-label={t('booking.time')}>
          {slots.map((s) => (
            <button
              key={s}
              type="button"
              role="option"
              aria-selected={s === time}
              onClick={() => onTime(s)}
              className={`h-12 rounded-xl border text-sm font-semibold transition active:scale-95 ${focusRing} ${
                s === time ? 'border-indigo-600 bg-indigo-600 text-white shadow-md shadow-indigo-600/20' : 'border-slate-200/80 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40'
              }`}
            >
              {formatTime(s)}
            </button>
          ))}
        </div>
      )}
      {/* Shown for every non-past day (open, fully booked or closed) once the slots have loaded. */}
      {slots !== null && date >= toDateStr(new Date()) && (
        <WaitlistCard slug={slug} service={service} staffId={staffId} date={date} hasSlots={slots.length > 0} />
      )}
    </div>
  );
}

function SummaryRows({ service, date, time, staffName }) {
  const { t } = useTranslation();
  const rows = [
    ['service', t('booking.service'), service.title],
    ['specialist', t('booking.specialist'), staffName],
    ['date', t('booking.date'), formatLongDate(date)],
    ['time', t('booking.time'), formatTime(time)],
    ['duration', t('booking.duration'), formatDuration(service.durationMin)],
    ['price', t('booking.price'), formatPrice(service.price)],
  ];
  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {rows.map(([k, label, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2.5">
          <dt className="text-slate-500">{label}</dt>
          <dd className={`text-right font-medium ${k === 'price' ? 'text-emerald-600' : 'text-slate-900'}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Confirmation({ result, onNew }) {
  const { t } = useTranslation();
  const { appointment: a, business } = result;
  return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
        <CheckCircle2 size={36} />
      </div>
      <h2 className="text-2xl font-bold tracking-tight text-slate-900">{t('booking.bookedTitle')}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {t('booking.bookedMessage', { name: business.name, id: a.id })}
      </p>
      <Card className="mt-6 border-slate-200/80 px-5 py-2 text-left">
        <SummaryRows service={a.service} date={a.date} time={a.startTime} staffName={a.staff.name} />
        <dl className="divide-y divide-slate-100 border-t border-slate-100 text-sm">
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-slate-500">{t('booking.name')}</dt>
            <dd className="font-medium text-slate-900">{a.clientName}</dd>
          </div>
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-slate-500">{t('booking.phone')}</dt>
            <dd className="font-medium text-slate-900">{formatMobile(a.clientPhone)}</dd>
          </div>
          {business.address && (
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-slate-500">{t('booking.location')}</dt>
              <dd className="text-right font-medium text-slate-900">{business.address}</dd>
            </div>
          )}
        </dl>
      </Card>
      <Button className="mt-6 h-12 w-full text-base" icon={CalendarPlus} onClick={() => downloadIcs(result)}>
        {t('booking.addToCalendar')}
      </Button>
      <Button variant="secondary" className="mt-3 h-12 w-full" onClick={onNew}>
        {t('booking.bookAnother')}
      </Button>
    </div>
  );
}

export default function BookingPage() {
  const { slug } = useParams();
  const toast = useToast();
  const { t } = useTranslation();
  const { user, isCustomer } = useAuth();
  // "Book Again" links arrive as ?serviceId=..&staffId=..; read them once.
  const [searchParams] = useSearchParams();
  const preselect = useRef({ serviceId: searchParams.get('serviceId'), staffId: searchParams.get('staffId') });

  const [profile, setProfile] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [step, setStep] = useState(0);
  const [service, setService] = useState(null);
  const [staffId, setStaffId] = useState(ANY);
  const [date, setDate] = useState(() => toDateStr(new Date()));
  const [time, setTime] = useState(null);
  const emptyForm = useCallback(() => ({ clientName: isCustomer ? user.name : '', clientPhone: isCustomer ? user.phone || '' : '', notes: '' }), [isCustomer, user]);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [conflict, setConflict] = useState(false);

  useEffect(() => {
    api
      .get(`/public/${slug}`)
      .then((res) => {
        setProfile(res.data);
        // Pre-select the service (and specialist) from the query string and jump to the date step.
        const { serviceId, staffId: wantedStaff } = preselect.current;
        const match = serviceId && res.data.services.find((s) => String(s.id) === serviceId);
        if (match) {
          setService(match);
          if (wantedStaff && res.data.staff.some((s) => String(s.id) === wantedStaff)) setStaffId(Number(wantedStaff));
          setStep(1);
        }
      })
      .catch((err) => {
        const e = parseError(err);
        if (e.status === 404) setNotFound(true);
        else toast.error(e.message);
      });
  }, [slug, toast]);

  // A signed-in customer gets their name and most recent phone number filled in (never overwriting what they typed).
  useEffect(() => {
    if (!isCustomer) return undefined;
    let cancelled = false;
    setForm((f) => ({ ...f, clientName: f.clientName || user.name, clientPhone: f.clientPhone || user.phone || '' }));
    api
      .get('/auth/me')
      .then((res) => {
        const phone = res.data.user.phone;
        if (!cancelled && phone) setForm((f) => ({ ...f, clientPhone: f.clientPhone || phone }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isCustomer, user]);

  const onSlotsLoaded = useCallback((message) => toast.error(message), [toast]);

  const goTo = (n, { scroll = true } = {}) => {
    setStep(n);
    if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectService = (s) => {
    if (service?.id !== s.id) setTime(null);
    setService(s);
    goTo(1);
  };

  const selectStaff = (id) => {
    setStaffId(id);
    setTime(null);
    setConflict(false);
  };

  const selectDate = (d) => {
    setDate(d);
    setTime(null);
    setConflict(false);
  };

  const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const staffName = staffId === ANY ? t('booking.anyAvailableLower') : profile?.staff.find((s) => s.id === staffId)?.name;

  const submit = async (e) => {
    e.preventDefault();
    const clientErrors = {};
    if (form.clientName.trim().length < 2) clientErrors.clientName = t('booking.nameError');
    if (!normalizeMobile(form.clientPhone)) clientErrors.clientPhone = phoneError();
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      toast.error(t('errors.fixFields'));
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const { data } = await api.post(`/public/${slug}/appointments`, {
        serviceId: service.id,
        staffId: staffId === ANY ? null : staffId,
        date,
        time,
        ...form,
      });
      setResult(data);
      toast.success(t('booking.bookedToast'));
      goTo(3);
    } catch (err) {
      const { status, message, fields } = parseError(err);
      if (status === 409 || status === 422) {
        // Slot gone: tell the user, drop the selection and reload fresh availability.
        toast.error(message);
        setTime(null);
        setConflict(true);
        setRefreshKey((k) => k + 1);
        goTo(1, { scroll: false });
      } else if (status === 400) {
        setErrors(fields);
        toast.error(message);
      } else {
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setResult(null);
    setService(null);
    setStaffId(ANY);
    setTime(null);
    setForm(emptyForm());
    setConflict(false);
    setDate(toDateStr(new Date()));
    goTo(0);
  };

  if (notFound) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <Card className="w-full max-w-sm">
          <EmptyState icon={Store} title={t('booking.notFoundTitle')} description={t('booking.notFoundHint')} />
        </Card>
      </main>
    );
  }

  const confirmed = step === 3 && result;
  const business = profile?.business;

  return (
    <main className="accent-scope min-h-screen bg-slate-50" style={{ '--accent': business?.accentColor || '#4f46e5' }}>
      <SiteNavbar />
      <BookingHero business={business} />

      <div className="mx-auto max-w-xl px-4 pb-32 pt-6">
        {!confirmed && <ProgressBar step={step} />}

        {!profile ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[76px] rounded-2xl" />
            ))}
          </div>
        ) : confirmed ? (
          <Confirmation result={result} onNew={reset} />
        ) : (
          <>
            {step === 0 && (
              <>
                <h2 className="mb-1 text-xl font-bold tracking-tight text-slate-900">{t('booking.selectService')}</h2>
                <p className="mb-4 text-sm text-slate-500">{t('booking.selectServiceHint')}</p>
                <ServiceStep services={profile.services} selected={service} onSelect={selectService} />
              </>
            )}

            {step === 1 && (
              <DateTimeStep
                slug={slug}
                service={service}
                staff={profile.staff}
                staffId={staffId}
                onStaff={selectStaff}
                date={date}
                time={time}
                onDate={selectDate}
                onTime={(s) => {
                  setTime(s);
                  setConflict(false);
                }}
                refreshKey={refreshKey}
                conflict={conflict}
                onSlotsLoaded={onSlotsLoaded}
              />
            )}

            {step === 2 && (
              <form id="details-form" onSubmit={submit} className="space-y-4" noValidate>
                <h2 className="text-xl font-bold tracking-tight text-slate-900">{t('booking.yourDetails')}</h2>
                <Card className="border-slate-200/80 px-5 py-2">
                  <SummaryRows service={service} date={date} time={time} staffName={staffName} />
                </Card>
                <Input label={t('booking.fullName')} value={form.clientName} onChange={setField('clientName')} error={errors.clientName} autoComplete="name" required className="py-3" />
                <Input
                  label={t('booking.mobile')}
                  type="tel"
                  inputMode="tel"
                  value={form.clientPhone}
                  onChange={setField('clientPhone')}
                  error={errors.clientPhone}
                  hint={t('booking.mobileHint')}
                  autoComplete="tel"
                  placeholder="05XX XXX XX XX"
                  required
                  className="py-3"
                />
                <div>
                  <label htmlFor="notes" className="mb-1.5 block text-sm font-medium text-slate-700">
                    {t('booking.notes')} <span className="font-normal text-slate-400">{t('common.optional')}</span>
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    maxLength={500}
                    value={form.notes}
                    onChange={setField('notes')}
                    placeholder={t('booking.notesPlaceholder')}
                    className="block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                  {errors.notes && <p className="mt-1 text-xs font-medium text-rose-600">{errors.notes}</p>}
                </div>
              </form>
            )}
          </>
        )}

        {profile && !confirmed && <ReviewsSection slug={slug} />}
      </div>

      {profile && !confirmed && step > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-xl gap-3">
            <Button variant="secondary" className="h-12 px-4" onClick={() => goTo(step - 1)} aria-label={t('common.back')} disabled={submitting}>
              <ArrowLeft size={18} />
            </Button>
            {step === 1 && (
              <Button className="h-12 flex-1 text-base" disabled={!time} onClick={() => goTo(2)}>
                {t('common.continue')}
              </Button>
            )}
            {step === 2 && (
              <Button type="submit" form="details-form" className="h-12 flex-1 text-base" loading={submitting} icon={Check}>
                {t('booking.confirm')}
              </Button>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
