import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, CalendarCheck, CalendarX, Check, CheckCircle2, ChevronRight, Clock, Store } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Button, Card, EmptyState, Input, Skeleton } from '../../components/ui';
import { formatDuration, formatPrice } from '../../utils/format';

const STEPS = ['Service', 'Date & Time', 'Your Details', 'Confirmation'];
const DAYS_AHEAD = 14;

const pad = (n) => String(n).padStart(2, '0');
const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseLocal = (str) => {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const formatLongDate = (str) =>
  parseLocal(str).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const formatTime = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

function ProgressBar({ step }) {
  return (
    <nav aria-label="Booking progress" className="mb-6">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
        Step {step + 1} of {STEPS.length} · {STEPS[step]}
      </p>
      <ol className="flex gap-1.5">
        {STEPS.map((label, i) => (
          <li
            key={label}
            aria-current={i === step ? 'step' : undefined}
            className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? 'bg-indigo-600' : 'bg-slate-200'}`}
          >
            <span className="sr-only">{label}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function ServiceStep({ services, selected, onSelect }) {
  if (!services.length) {
    return (
      <Card>
        <EmptyState icon={Briefcase} title="No services yet" description="This business has not published any services for booking yet." />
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
            className={`flex min-h-[72px] w-full items-center gap-4 rounded-2xl border bg-white p-4 text-left shadow-soft transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
              selected?.id === s.id ? 'border-indigo-500 ring-1 ring-indigo-500' : 'border-slate-100 hover:border-indigo-200'
            }`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Briefcase size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-slate-900">{s.title}</span>
              <span className="mt-0.5 flex items-center gap-1 text-sm text-slate-500">
                <Clock size={14} /> {formatDuration(s.durationMin)}
              </span>
            </span>
            <span className="font-semibold text-emerald-600">{formatPrice(s.price)}</span>
            <ChevronRight size={18} className="shrink-0 text-slate-300" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function DateTimeStep({ slug, service, date, time, onDate, onTime, refreshKey, onSlotsLoaded }) {
  const [slots, setSlots] = useState(null);
  const days = useMemo(() => {
    const start = new Date();
    return Array.from({ length: DAYS_AHEAD }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      return { str: toDateStr(d), weekday: d.toLocaleDateString('en-US', { weekday: 'short' }), day: d.getDate(), month: d.toLocaleDateString('en-US', { month: 'short' }) };
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setSlots(null);
    api
      .get(`/public/${slug}/slots`, { params: { date, serviceId: service.id } })
      .then((res) => !cancelled && setSlots(res.data.slots))
      .catch((err) => {
        if (cancelled) return;
        setSlots([]);
        onSlotsLoaded(parseError(err).message);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, service.id, date, refreshKey, onSlotsLoaded]);

  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold text-slate-700">Pick a date</h2>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2" role="listbox" aria-label="Date">
        {days.map((d) => (
          <button
            key={d.str}
            type="button"
            role="option"
            aria-selected={d.str === date}
            onClick={() => onDate(d.str)}
            className={`flex h-[76px] w-16 shrink-0 flex-col items-center justify-center rounded-2xl border text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
              d.str === date ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
            }`}
          >
            <span className="text-xs font-medium opacity-80">{d.weekday}</span>
            <span className="text-xl font-bold leading-tight">{d.day}</span>
            <span className="text-[11px] opacity-80">{d.month}</span>
          </button>
        ))}
      </div>

      <h2 className="mb-3 mt-6 text-sm font-semibold text-slate-700">Available times · {formatLongDate(date)}</h2>
      {slots === null ? (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : slots.length === 0 ? (
        <Card>
          <EmptyState icon={CalendarX} title="No available times" description="This day is closed or fully booked. Try another date." />
        </Card>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4" role="listbox" aria-label="Time">
          {slots.map((s) => (
            <button
              key={s}
              type="button"
              role="option"
              aria-selected={s === time}
              onClick={() => onTime(s)}
              className={`h-12 rounded-xl border text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                s === time ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
              }`}
            >
              {formatTime(s)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryRows({ service, date, time }) {
  const rows = [
    ['Service', service.title],
    ['Date', formatLongDate(date)],
    ['Time', formatTime(time)],
    ['Duration', formatDuration(service.durationMin)],
    ['Price', formatPrice(service.price)],
  ];
  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-2.5">
          <dt className="text-slate-500">{k}</dt>
          <dd className="text-right font-medium text-slate-900">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Confirmation({ result, onNew }) {
  const { appointment: a, business } = result;
  return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <CheckCircle2 size={36} />
      </div>
      <h2 className="text-2xl font-bold text-slate-900">You&apos;re booked!</h2>
      <p className="mt-1 text-sm text-slate-500">
        Your appointment at {business.name} is confirmed. Reference #{a.id}.
      </p>
      <Card className="mt-6 px-5 py-2 text-left">
        <SummaryRows service={a.service} date={a.date} time={a.startTime} />
        <dl className="divide-y divide-slate-100 border-t border-slate-100 text-sm">
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-slate-500">Name</dt>
            <dd className="font-medium text-slate-900">{a.clientName}</dd>
          </div>
          <div className="flex justify-between gap-4 py-2.5">
            <dt className="text-slate-500">Phone</dt>
            <dd className="font-medium text-slate-900">{a.clientPhone}</dd>
          </div>
        </dl>
      </Card>
      <Button variant="secondary" className="mt-6 w-full py-3.5" onClick={onNew}>
        Book another appointment
      </Button>
    </div>
  );
}

export default function BookingPage() {
  const { slug } = useParams();
  const toast = useToast();

  const [profile, setProfile] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [step, setStep] = useState(0);
  const [service, setService] = useState(null);
  const [date, setDate] = useState(() => toDateStr(new Date()));
  const [time, setTime] = useState(null);
  const [form, setForm] = useState({ clientName: '', clientPhone: '', notes: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    api
      .get(`/public/${slug}`)
      .then((res) => setProfile(res.data))
      .catch((err) => {
        const e = parseError(err);
        if (e.status === 404) setNotFound(true);
        else toast.error(e.message);
      });
  }, [slug, toast]);

  const onSlotsLoaded = useCallback((message) => toast.error(message), [toast]);

  const goTo = (n) => {
    setStep(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectService = (s) => {
    if (service?.id !== s.id) setTime(null);
    setService(s);
    goTo(1);
  };

  const selectDate = (d) => {
    setDate(d);
    setTime(null);
  };

  const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});
    try {
      const { data } = await api.post(`/public/${slug}/appointments`, { serviceId: service.id, date, time, ...form });
      setResult(data);
      toast.success('Appointment booked successfully.');
      goTo(3);
    } catch (err) {
      const { status, message, fields } = parseError(err);
      if (status === 409 || status === 422) {
        // Slot gone: tell the user, drop the selection and reload fresh availability.
        toast.error(message);
        setTime(null);
        setRefreshKey((k) => k + 1);
        goTo(1);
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
    setTime(null);
    setForm({ clientName: '', clientPhone: '', notes: '' });
    setDate(toDateStr(new Date()));
    goTo(0);
  };

  if (notFound) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <Card className="w-full max-w-sm">
          <EmptyState icon={Store} title="Business not found" description="This booking link is invalid. Please check the address with the business." />
        </Card>
      </main>
    );
  }

  const confirmed = step === 3 && result;

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <CalendarCheck size={20} />
          </span>
          <div className="min-w-0">
            {profile ? <h1 className="truncate text-base font-bold text-slate-900">{profile.business.name}</h1> : <Skeleton className="h-5 w-44" />}
            <p className="text-xs text-slate-500">Online appointment booking</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-xl px-4 pb-32 pt-6">
        {!confirmed && <ProgressBar step={step} />}

        {!profile ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[72px] rounded-2xl" />
            ))}
          </div>
        ) : confirmed ? (
          <Confirmation result={result} onNew={reset} />
        ) : (
          <>
            {step === 0 && (
              <>
                <h2 className="mb-1 text-xl font-bold text-slate-900">Select a service</h2>
                <p className="mb-4 text-sm text-slate-500">What would you like to book?</p>
                <ServiceStep services={profile.services} selected={service} onSelect={selectService} />
              </>
            )}

            {step === 1 && (
              <DateTimeStep
                slug={slug}
                service={service}
                date={date}
                time={time}
                onDate={selectDate}
                onTime={setTime}
                refreshKey={refreshKey}
                onSlotsLoaded={onSlotsLoaded}
              />
            )}

            {step === 2 && (
              <form id="details-form" onSubmit={submit} className="space-y-4">
                <h2 className="text-xl font-bold text-slate-900">Your details</h2>
                <Card className="px-5 py-2">
                  <SummaryRows service={service} date={date} time={time} />
                </Card>
                <Input label="Full name" value={form.clientName} onChange={setField('clientName')} error={errors.clientName} autoComplete="name" required className="py-3" />
                <Input
                  label="Phone number"
                  type="tel"
                  inputMode="tel"
                  value={form.clientPhone}
                  onChange={setField('clientPhone')}
                  error={errors.clientPhone}
                  autoComplete="tel"
                  placeholder="+90 5xx xxx xx xx"
                  required
                  className="py-3"
                />
                <div>
                  <label htmlFor="notes" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Notes <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    maxLength={500}
                    value={form.notes}
                    onChange={setField('notes')}
                    placeholder="Anything the business should know?"
                    className="block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                  {errors.notes && <p className="mt-1 text-xs font-medium text-rose-600">{errors.notes}</p>}
                </div>
              </form>
            )}
          </>
        )}
      </div>

      {profile && !confirmed && step > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-xl gap-3">
            <Button variant="secondary" className="h-12 px-4" onClick={() => goTo(step - 1)} aria-label="Back" disabled={submitting}>
              <ArrowLeft size={18} />
            </Button>
            {step === 1 && (
              <Button className="h-12 flex-1 text-base" disabled={!time} onClick={() => goTo(2)}>
                Continue
              </Button>
            )}
            {step === 2 && (
              <Button type="submit" form="details-form" className="h-12 flex-1 text-base" loading={submitting} icon={Check}>
                Confirm booking
              </Button>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
