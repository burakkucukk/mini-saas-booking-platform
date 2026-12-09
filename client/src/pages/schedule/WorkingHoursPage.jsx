import { useEffect, useState } from 'react';
import { Coffee, Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Button, Card, PageHeader, Skeleton, Toggle } from '../../components/ui';
import DaysOffSection from './DaysOffSection';
import { dayName, DISPLAY_DAY_ORDER } from '../../utils/format';

const DEFAULT_DAY = { startTime: '09:00', endTime: '18:00', breakStart: null, breakEnd: null };

function TimeInput({ value, onChange, label, invalid }) {
  return (
    <input
      type="time"
      aria-label={label}
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      className={`w-[7.5rem] rounded-lg border bg-white px-2.5 py-2 text-sm focus:outline-none focus:ring-2 ${
        invalid ? 'border-rose-300 focus:ring-rose-200' : 'border-slate-200 focus:border-indigo-400 focus:ring-indigo-100'
      }`}
    />
  );
}

export default function WorkingHoursPage() {
  const toast = useToast();
  const { t } = useTranslation();
  const [days, setDays] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    api
      .get('/business/schedule')
      .then(({ data }) => setDays(data.days))
      .catch((err) => {
        toast.error(parseError(err).message);
        setDays([]);
      });
  }, [toast]);

  const update = (dayOfWeek, patch) => {
    setDirty(true);
    setDays((list) => list.map((d) => (d.dayOfWeek === dayOfWeek ? { ...d, ...patch } : d)));
  };

  const toggleOpen = (d, isOpen) => update(d.dayOfWeek, isOpen ? { isOpen, ...DEFAULT_DAY } : { isOpen });
  const toggleBreak = (d, on) =>
    update(d.dayOfWeek, on ? { breakStart: '12:00', breakEnd: '13:00' } : { breakStart: null, breakEnd: null });

  const save = async () => {
    setSaving(true);
    setErrors({});
    try {
      const { data } = await api.put('/business/schedule', { days });
      setDays(data.days);
      setDirty(false);
      toast.success(t('hours.saved'));
    } catch (err) {
      const { message, fields } = parseError(err);
      setErrors(fields);
      toast.error(Object.keys(fields).length ? Object.values(fields)[0] : message);
    } finally {
      setSaving(false);
    }
  };

  const errorFor = (index) => Object.entries(errors).find(([k]) => k.startsWith(`days.${index}.`))?.[1];

  return (
    <>
      <PageHeader
        title={t('hours.title')}
        description={t('hours.description')}
        action={
          <Button icon={Save} onClick={save} loading={saving} disabled={!dirty || !days}>
            {t('common.saveChanges')}
          </Button>
        }
      />

      {days === null ? (
        <Card className="divide-y divide-slate-100">
          {DISPLAY_DAY_ORDER.map((d) => (
            <div key={d} className="flex items-center gap-4 p-5">
              <Skeleton className="h-6 w-11 rounded-full" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="ml-auto h-9 w-56" />
            </div>
          ))}
        </Card>
      ) : (
        <Card className="divide-y divide-slate-100">
          {DISPLAY_DAY_ORDER.map((dow) => {
            const index = days.findIndex((d) => d.dayOfWeek === dow);
            const d = days[index];
            if (!d) return null;
            const hasBreak = Boolean(d.breakStart);
            const err = errorFor(index);
            return (
              <div key={dow} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <Toggle checked={d.isOpen} onChange={(v) => toggleOpen(d, v)} label={t('hours.dayOpen', { day: dayName(dow) })} />
                  <span className={`w-24 text-sm font-semibold ${d.isOpen ? 'text-slate-900' : 'text-slate-400'}`}>{dayName(dow)}</span>

                  {d.isOpen ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <TimeInput label={t('hours.dayOpens', { day: dayName(dow) })} value={d.startTime} onChange={(v) => update(dow, { startTime: v })} invalid={Boolean(err)} />
                      <span className="text-slate-400">–</span>
                      <TimeInput label={t('hours.dayCloses', { day: dayName(dow) })} value={d.endTime} onChange={(v) => update(dow, { endTime: v })} invalid={Boolean(err)} />
                      <button
                        type="button"
                        onClick={() => toggleBreak(d, !hasBreak)}
                        className={`ml-1 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                          hasBreak ? 'bg-amber-50 text-amber-700' : 'text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        <Coffee size={14} /> {hasBreak ? t('hours.removeBreak') : t('hours.addBreak')}
                      </button>
                    </div>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500">{t('hours.closed')}</span>
                  )}
                </div>

                {d.isOpen && hasBreak && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 pl-0 sm:pl-[10.5rem]">
                    <span className="text-xs font-medium text-amber-700">{t('hours.break')}</span>
                    <TimeInput label={t('hours.breakStarts', { day: dayName(dow) })} value={d.breakStart} onChange={(v) => update(dow, { breakStart: v })} invalid={Boolean(err)} />
                    <span className="text-slate-400">–</span>
                    <TimeInput label={t('hours.breakEnds', { day: dayName(dow) })} value={d.breakEnd} onChange={(v) => update(dow, { breakEnd: v })} invalid={Boolean(err)} />
                  </div>
                )}
                {err && <p className="mt-2 text-xs font-medium text-rose-600 sm:pl-[10.5rem]">{err}</p>}
              </div>
            );
          })}
        </Card>
      )}

      <DaysOffSection />
    </>
  );
}
