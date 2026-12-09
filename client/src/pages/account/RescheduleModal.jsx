import { useEffect, useMemo, useState } from 'react';
import { CalendarX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Button, Modal, Select, Skeleton } from '../../components/ui';
import { addDays, formatClock, formatDateLong, formatDayNumber, formatWeekday, todayStr } from '../../utils/dates';

const DAYS_AHEAD = 14;
const SAME = 'same';
const ANY = 'any';

/** Moves an upcoming appointment: pick a new date and a free 30-minute slot. The server re-checks everything atomically. */
export default function RescheduleModal({ appointment: a, onClose, onDone }) {
  const toast = useToast();
  const { t } = useTranslation();
  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(todayStr(), i)), []);
  const [date, setDate] = useState(a.date >= days[0] ? a.date : days[0]);
  const [time, setTime] = useState(null);
  const [staffChoice, setStaffChoice] = useState(SAME);
  const [staff, setStaff] = useState([]);
  const [slots, setSlots] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get(`/public/${a.business.slug}`)
      .then((res) => setStaff(res.data.staff))
      .catch(() => {});
  }, [a.business.slug]);

  const staffId = staffChoice === SAME ? a.staff.id : staffChoice;

  useEffect(() => {
    let cancelled = false;
    setSlots(null);
    api
      .get(`/public/${a.business.slug}/slots`, { params: { date, serviceId: a.service.id, staffId } })
      .then((res) => !cancelled && setSlots(res.data.slots))
      .catch((err) => {
        if (cancelled) return;
        setSlots([]);
        toast.error(parseError(err).message);
      });
    return () => {
      cancelled = true;
    };
  }, [a.business.slug, a.service.id, staffId, date, refreshKey, toast]);

  const pickDate = (d) => {
    setDate(d);
    setTime(null);
  };

  const submit = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch(`/customer/appointments/${a.id}/reschedule`, {
        date,
        time,
        staffId: staffChoice === SAME ? undefined : staffChoice,
      });
      toast.success(t('reschedule.done'));
      onDone(data.appointment);
    } catch (err) {
      const { status, message } = parseError(err);
      toast.error(message);
      if (status === 409 || status === 422) {
        // Slot taken or no longer allowed: refresh availability so the customer can choose again.
        setTime(null);
        setRefreshKey((k) => k + 1);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={t('reschedule.title')}>
      <p className="-mt-2 mb-4 text-sm text-slate-500">
        {a.service.title} {t('reschedule.at')} <span className="font-medium text-slate-700">{a.business.name}</span> · {t('reschedule.currently')} {formatDateLong(a.date)}, {formatClock(a.startTime)}
      </p>

      {staff.length > 1 && (
        <Select label={t('booking.specialist')} value={staffChoice} onChange={(e) => { setStaffChoice(e.target.value === SAME || e.target.value === ANY ? e.target.value : Number(e.target.value)); setTime(null); }} fieldClassName="mb-4">
          <option value={SAME}>{t('reschedule.sameSpecialist', { name: a.staff.name })}</option>
          <option value={ANY}>{t('booking.anyAvailableLower')}</option>
          {staff
            .filter((s) => s.id !== a.staff.id)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </Select>
      )}

      <p className="mb-2 text-sm font-semibold text-slate-700">{t('reschedule.newDate')}</p>
      <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-2" role="listbox" aria-label={t('reschedule.newDate')}>
        {days.map((d) => (
          <button
            key={d}
            type="button"
            role="option"
            aria-selected={d === date}
            onClick={() => pickDate(d)}
            className={`flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-center transition active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              d === date ? 'border-indigo-600 bg-indigo-600 text-white shadow-md shadow-indigo-600/20' : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
            }`}
          >
            <span className="text-[11px] font-medium opacity-80">{formatWeekday(d)}</span>
            <span className="text-lg font-bold leading-tight">{formatDayNumber(d)}</span>
          </button>
        ))}
      </div>

      <p className="mb-2 mt-4 text-sm font-semibold text-slate-700">{t('booking.availableTimes')} · {formatDateLong(date)}</p>
      {slots === null ? (
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : slots.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl bg-slate-50 px-4 py-6 text-center">
          <CalendarX size={22} className="text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">{t('booking.noTimesTitle')}</p>
          <p className="text-xs text-slate-500">{t('reschedule.noTimesHint')}</p>
        </div>
      ) : (
        <div className="grid max-h-44 grid-cols-4 gap-2 overflow-y-auto pr-1" role="listbox" aria-label={t('reschedule.newTime')}>
          {slots.map((s) => (
            <button
              key={s}
              type="button"
              role="option"
              aria-selected={s === time}
              onClick={() => setTime(s)}
              className={`h-10 rounded-lg border text-sm font-semibold transition active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                s === time ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40'
              }`}
            >
              {formatClock(s)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('reschedule.keep')}
        </Button>
        <Button onClick={submit} loading={saving} disabled={!time}>
          {t('reschedule.confirm')}
        </Button>
      </div>
    </Modal>
  );
}
