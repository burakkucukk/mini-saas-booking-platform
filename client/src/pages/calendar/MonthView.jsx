import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { STATUS_META } from '../../utils/appointments';
import { formatClock, formatDayNumber, formatWeekday, monthWeeks, todayStr } from '../../utils/dates';

const MAX_CHIPS = 3;
const WEEKDAYS = ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-10', '2026-01-11']; // Mon..Sun reference dates

export default function MonthView({ date, appointments, colors, onSelect, onOpenDay }) {
  const { t } = useTranslation();
  const today = todayStr();
  const weeks = useMemo(() => monthWeeks(date), [date]);
  const byDay = useMemo(() => {
    const map = {};
    for (const a of appointments) (map[a.date] ||= []).push(a);
    return map;
  }, [appointments]);
  const month = date.slice(0, 7);

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-soft">
      <div className="min-w-[640px]">
        <div className="grid grid-cols-7 border-b border-slate-200/80 bg-slate-50/60">
          {WEEKDAYS.map((d) => (
            <div key={d} className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {formatWeekday(d)}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} className="grid grid-cols-7 border-b border-slate-100 last:border-b-0">
            {week.map((day) => {
              const inMonth = day.startsWith(month);
              const items = inMonth ? byDay[day] || [] : [];
              return (
                <div key={day} className={`min-h-[7.5rem] border-l border-slate-100 p-1.5 first:border-l-0 ${inMonth ? '' : 'bg-slate-50/60'}`}>
                  <button
                    type="button"
                    onClick={() => onOpenDay(day)}
                    aria-label={t('appointments.openDay', { day })}
                    className={`mb-1 flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      day === today ? 'bg-indigo-600 text-white' : inMonth ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-300'
                    }`}
                  >
                    {formatDayNumber(day)}
                  </button>
                  <div className="space-y-1">
                    {items.slice(0, MAX_CHIPS).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => onSelect(a)}
                        title={`${a.clientName} · ${a.service.title}`}
                        style={{ borderLeftColor: colors[a.staff.id] || '#94a3b8' }}
                        className={`block w-full truncate rounded-md border-l-[3px] px-1.5 py-0.5 text-left text-[11px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${STATUS_META[a.status].block} ${
                          a.status === 'cancelled' ? 'line-through' : ''
                        }`}
                      >
                        {formatClock(a.startTime)} {a.clientName}
                      </button>
                    ))}
                    {items.length > MAX_CHIPS && (
                      <button type="button" onClick={() => onOpenDay(day)} className="px-1.5 text-[11px] font-semibold text-indigo-600 hover:underline">
                        {t('appointments.more', { count: items.length - MAX_CHIPS })}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
