import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarCheck, CalendarX2, ChevronLeft, ChevronRight, Plus, UserX } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Button, Card, PageHeader, Select, Skeleton } from '../../components/ui';
import { STATUS_OPTIONS, staffColorMap } from '../../utils/appointments';
import { addDays, addMonths, endOfMonth, formatDayNumber, formatWeekday, periodLabel, startOfMonth, startOfWeek, todayStr } from '../../utils/dates';
import AppointmentDrawer from './AppointmentDrawer';
import MonthView from './MonthView';
import NewAppointmentModal from './NewAppointmentModal';
import TimeGrid from './TimeGrid';

const VIEWS = [
  { id: 'day', label: 'appointments.day' },
  { id: 'week', label: 'appointments.week' },
  { id: 'month', label: 'appointments.month' },
];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function rangeFor(view, date) {
  if (view === 'day') return { start: date, end: date };
  if (view === 'week') return { start: startOfWeek(date), end: addDays(startOfWeek(date), 6) };
  return { start: startOfMonth(date), end: endOfMonth(date) };
}

function shift(view, date, direction) {
  if (view === 'day') return addDays(date, direction);
  if (view === 'week') return addDays(date, 7 * direction);
  return addMonths(date, direction);
}

function Kpi({ icon: Icon, label, value, tone, loading }) {
  const tones = { indigo: 'bg-indigo-50 text-indigo-600', emerald: 'bg-emerald-50 text-emerald-600', amber: 'bg-amber-50 text-amber-600' };
  return (
    <Card className="flex items-center gap-4 border-slate-200/80 p-4">
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon size={20} />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {loading ? <Skeleton className="mt-1 h-7 w-14" /> : <p className="text-2xl font-bold tracking-tight text-slate-900">{value}</p>}
      </div>
    </Card>
  );
}

function StaffPill({ active, color, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
        active ? 'border-slate-900 bg-slate-900 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
      }`}
    >
      {color && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}
      {children}
    </button>
  );
}

export default function AppointmentsPage() {
  const toast = useToast();
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const [view, setView] = useState(VIEWS.some((v) => v.id === params.get('view')) ? params.get('view') : 'week');
  const [date, setDate] = useState(DATE_RE.test(params.get('date') || '') ? params.get('date') : todayStr());
  const [staff, setStaff] = useState([]);
  const [staffId, setStaffId] = useState('');
  const [status, setStatus] = useState('');
  const [data, setData] = useState(null); // { appointments, stats } for the current query
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    api
      .get('/business/staff')
      .then((res) => setStaff(res.data.staff))
      .catch((err) => toast.error(parseError(err).message));
  }, [toast]);

  const range = useMemo(() => rangeFor(view, date), [view, date]);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    api
      .get('/business/appointments', { params: { start: range.start, end: range.end, staffId: staffId || undefined, status: status || undefined } })
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => {
        if (cancelled) return;
        toast.error(parseError(err).message);
        setData({ appointments: [], stats: { total: 0, completedRate: 0, noShowRate: 0 } });
      });
    return () => {
      cancelled = true;
    };
  }, [range, staffId, status, refresh, toast]);

  const reload = useCallback(() => setRefresh((n) => n + 1), []);
  const colors = useMemo(() => staffColorMap(staff), [staff]);
  const appointments = data?.appointments;

  const columns = useMemo(() => {
    const today = todayStr();
    if (view === 'week') {
      return Array.from({ length: 7 }, (_, i) => {
        const day = addDays(range.start, i);
        return {
          key: day,
          label: formatWeekday(day),
          sublabel: formatDayNumber(day),
          isToday: day === today,
          appointments: (appointments || []).filter((a) => a.date === day),
        };
      });
    }
    // Day view: one column per staff member (inactive ones only when they still have appointments that day).
    const visible = staff.filter((s) => (staffId ? String(s.id) === staffId : s.isActive || (appointments || []).some((a) => a.staff.id === s.id)));
    return visible.map((s) => ({
      key: s.id,
      label: s.name,
      sublabel: s.title,
      dot: colors[s.id],
      isToday: false,
      appointments: (appointments || []).filter((a) => a.staff.id === s.id),
    }));
  }, [view, range.start, appointments, staff, staffId, colors, i18n.language]);

  const handleChanged = (updated) => {
    setSelected(updated);
    reload();
  };

  const isToday = date === todayStr();

  return (
    <>
      <PageHeader
        title={t('appointments.title')}
        description={t('appointments.description')}
        action={
          <Button icon={Plus} onClick={() => setCreating(true)}>
            {t('appointments.new')}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi icon={CalendarCheck} label={t('appointments.total')} value={data?.stats.total} tone="indigo" loading={!data} />
        <Kpi icon={CalendarX2} label={t('appointments.completionRate')} value={`${data?.stats.completedRate ?? 0}%`} tone="emerald" loading={!data} />
        <Kpi icon={UserX} label={t('appointments.noShowRate')} value={`${data?.stats.noShowRate ?? 0}%`} tone="amber" loading={!data} />
      </div>

      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-white shadow-sm">
            <button onClick={() => setDate(shift(view, date, -1))} aria-label={t('appointments.previous')} className="rounded-l-lg p-2 text-slate-600 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
              <ChevronLeft size={18} />
            </button>
            <button onClick={() => setDate(shift(view, date, 1))} aria-label={t('appointments.next')} className="rounded-r-lg border-l border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
              <ChevronRight size={18} />
            </button>
          </div>
          <Button variant="secondary" className="!px-3.5 !py-2" onClick={() => setDate(todayStr())} disabled={isToday && view === 'day'}>
            {t('appointments.todayBtn')}
          </Button>
          <h2 className="ml-1 text-base font-semibold text-slate-900">{periodLabel(view, date)}</h2>
        </div>

        <div role="tablist" aria-label={t('appointments.calendarView')} className="inline-flex self-start rounded-lg bg-slate-100 p-1 lg:self-auto">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              role="tab"
              aria-selected={view === v.id}
              onClick={() => setView(v.id)}
              className={`rounded-md px-4 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                view === v.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {t(v.label)}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="group" aria-label={t('appointments.filterStaff')}>
          <StaffPill active={staffId === ''} onClick={() => setStaffId('')}>
            {t('appointments.allStaff')}
          </StaffPill>
          {staff
            .filter((s) => s.isActive)
            .map((s) => (
              <StaffPill key={s.id} active={staffId === String(s.id)} color={colors[s.id]} onClick={() => setStaffId(String(s.id))}>
                {s.name}
              </StaffPill>
            ))}
        </div>
        <Select aria-label={t('appointments.filterStatus')} value={status} onChange={(e) => setStatus(e.target.value)} fieldClassName="sm:w-44">
          <option value="">{t('appointments.allStatuses')}</option>
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>

      {!data ? (
        <Skeleton className="h-[28rem] rounded-2xl" />
      ) : (
        <>
          {appointments.length === 0 && (
            <div className="mb-3 flex items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
              <CalendarCheck size={18} className="text-indigo-500" />
              {staffId || status ? t('appointments.emptyFiltered') : t('appointments.empty')}
            </div>
          )}
          {view === 'month' ? (
            <MonthView
              date={date}
              appointments={appointments}
              colors={colors}
              onSelect={setSelected}
              onOpenDay={(day) => {
                setDate(day);
                setView('day');
              }}
            />
          ) : (
            <TimeGrid columns={columns} colors={colors} minColWidth={view === 'day' ? 170 : 120} onSelect={setSelected} />
          )}
        </>
      )}

      <AppointmentDrawer appointment={selected} onClose={() => setSelected(null)} onChanged={handleChanged} />
      <NewAppointmentModal
        open={creating}
        onClose={() => setCreating(false)}
        staff={staff.filter((s) => s.isActive)}
        initialDate={date}
        onCreated={(a) => {
          // Jump to the booked day so the new appointment is visible right away.
          setDate(a.date);
          reload();
        }}
      />
    </>
  );
}
