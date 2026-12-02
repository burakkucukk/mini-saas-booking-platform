import { useEffect, useMemo, useState } from 'react';
import { STATUS_META } from '../../utils/appointments';
import { formatClock, nowMinutes, toMin } from '../../utils/dates';

const PX_PER_MIN = 1; // 60 px per hour
const MIN_BLOCK_HEIGHT = 26;
const GUTTER = 72;

/** Side-by-side lanes for overlapping appointments within one column. */
function layoutColumn(appointments) {
  const items = appointments
    .map((a) => ({ a, start: toMin(a.startTime), end: toMin(a.endTime) }))
    .sort((x, y) => x.start - y.start || x.end - y.end);

  const placed = [];
  let cluster = [];
  let clusterEnd = -1;
  let laneEnds = [];

  const flush = () => {
    cluster.forEach((item) => placed.push({ ...item, lanes: laneEnds.length }));
    cluster = [];
    laneEnds = [];
  };

  for (const item of items) {
    if (item.start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = item.end;
    cluster.push({ ...item, lane });
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  flush();
  return placed;
}

function Block({ item, color, onSelect }) {
  const { a, start, end, lane, lanes } = item;
  const meta = STATUS_META[a.status];
  const height = Math.max((end - start) * PX_PER_MIN, MIN_BLOCK_HEIGHT);
  const compact = height < 48;
  return (
    <button
      type="button"
      onClick={() => onSelect(a)}
      title={`${a.clientName} · ${a.service.title} · ${meta.label}`}
      style={{
        top: 0,
        height: height - 2,
        left: `calc(${(lane / lanes) * 100}% + 2px)`,
        width: `calc(${100 / lanes}% - 4px)`,
        borderLeftColor: color,
        transform: `translateY(${start * PX_PER_MIN}px)`,
      }}
      className={`absolute overflow-hidden rounded-lg border-l-[3px] px-2 py-1 text-left text-xs shadow-sm ring-1 ring-inset ring-slate-900/5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${meta.block} ${
        a.status === 'cancelled' ? 'opacity-70' : ''
      }`}
    >
      <p className={`truncate font-semibold ${a.status === 'cancelled' ? 'line-through' : ''}`}>
        {compact ? `${formatClock(a.startTime)} · ${a.clientName}` : a.clientName}
      </p>
      {!compact && (
        <>
          <p className="truncate opacity-80">{a.service.title}</p>
          <p className="truncate opacity-60">
            {formatClock(a.startTime)} – {formatClock(a.endTime)}
          </p>
        </>
      )}
    </button>
  );
}

/**
 * Vertical hour grid. Each column is a staff member (Day view) or a calendar day (Week view).
 * @param columns [{ key, label, sublabel, isToday, appointments }]
 */
export default function TimeGrid({ columns, colors, minColWidth, onSelect, defaultStartHour = 8, defaultEndHour = 20 }) {
  const [now, setNow] = useState(nowMinutes);
  useEffect(() => {
    const id = setInterval(() => setNow(nowMinutes()), 60000);
    return () => clearInterval(id);
  }, []);

  const { startHour, endHour, laidOut } = useMemo(() => {
    const all = columns.flatMap((c) => c.appointments);
    const first = all.length ? Math.floor(Math.min(...all.map((a) => toMin(a.startTime))) / 60) : defaultStartHour;
    const last = all.length ? Math.ceil(Math.max(...all.map((a) => toMin(a.endTime))) / 60) : defaultEndHour;
    return {
      startHour: Math.min(first, defaultStartHour),
      endHour: Math.max(last, defaultEndHour),
      laidOut: columns.map((c) => layoutColumn(c.appointments)),
    };
  }, [columns, defaultStartHour, defaultEndHour]);

  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const bodyHeight = hours.length * 60 * PX_PER_MIN;
  const template = { gridTemplateColumns: `${GUTTER}px repeat(${columns.length}, minmax(${minColWidth}px, 1fr))` };
  const lineStyle = {
    backgroundImage: 'linear-gradient(to bottom, rgb(226 232 240) 1px, transparent 1px), linear-gradient(to bottom, rgb(241 245 249) 1px, transparent 1px)',
    backgroundSize: '100% 60px, 100% 30px',
  };

  return (
    <div className="max-h-[68vh] overflow-auto rounded-2xl border border-slate-200/80 bg-white shadow-soft">
      <div style={{ minWidth: GUTTER + columns.length * minColWidth }}>
        <div className="sticky top-0 z-20 grid border-b border-slate-200/80 bg-white/95 backdrop-blur" style={template}>
          <div className="sticky left-0 z-10 bg-white" />
          {columns.map((c) => (
            <div key={c.key} className="border-l border-slate-100 px-3 py-2.5 text-center">
              {c.dot && <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: c.dot }} />}
              <span className={`text-sm font-semibold ${c.isToday ? 'text-indigo-600' : 'text-slate-900'}`}>{c.label}</span>
              {c.sublabel && <p className="truncate text-xs text-slate-500">{c.sublabel}</p>}
            </div>
          ))}
        </div>

        <div className="grid" style={template}>
          <div className="sticky left-0 z-10 bg-white" style={{ height: bodyHeight }}>
            {hours.map((h, i) => (
              <div key={h} className="whitespace-nowrap pr-2 text-right text-[11px] font-medium text-slate-400" style={{ height: 60 * PX_PER_MIN, transform: i === 0 ? undefined : 'translateY(-7px)' }}>
                {i === 0 ? '' : formatClock(`${h}:00`)}
              </div>
            ))}
          </div>

          {columns.map((c, i) => (
            <div key={c.key} className={`relative border-l border-slate-100 ${c.isToday ? 'bg-indigo-50/30' : ''}`} style={{ height: bodyHeight, ...lineStyle }}>
              <div className="absolute inset-0" style={{ top: -startHour * 60 * PX_PER_MIN }}>
                {laidOut[i].map((item) => (
                  <Block key={item.a.id} item={item} color={colors[item.a.staff.id] || '#94a3b8'} onSelect={onSelect} />
                ))}
                {c.isToday && now >= startHour * 60 && now <= endHour * 60 && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: now * PX_PER_MIN }}>
                    <span className="-ml-1 h-2 w-2 rounded-full bg-rose-500" />
                    <span className="h-px flex-1 bg-rose-500" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
