import { Card, Skeleton } from '../ui';

// Shared chart palette (slate / indigo / emerald / amber, matching the app theme).
export const CHART_COLORS = { indigo: '#4f46e5', emerald: '#10b981', amber: '#f59e0b', slate: '#94a3b8', grid: '#e2e8f0' };

export const AXIS_PROPS = { tick: { fill: '#64748b', fontSize: 12 }, tickLine: false, axisLine: false };

/** Card with a title and a fixed-height chart area. Shows a skeleton while loading and `empty` when there is no data. */
export function ChartCard({ title, subtitle, loading, empty, height = 288, action, className = '', children }) {
  return (
    <Card className={`border-slate-200/80 p-5 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div style={{ height }}>
        {loading ? (
          <Skeleton className="h-full w-full rounded-xl" />
        ) : empty ? (
          <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center">
            <p className="text-sm font-medium text-slate-600">{empty.title}</p>
            <p className="mt-1 max-w-xs text-xs text-slate-400">{empty.description}</p>
          </div>
        ) : (
          children
        )}
      </div>
    </Card>
  );
}

/** Recharts tooltip with a soft card look. `rows` maps a payload entry to { label, value }. */
export function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-xs shadow-lg">
      <p className="mb-1.5 font-semibold text-slate-900">{labelFormatter ? labelFormatter(label) : label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center justify-between gap-4 text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill }} />
            {p.name}
          </span>
          <span className="font-semibold tabular-nums text-slate-900">{valueFormatter ? valueFormatter(p.value, p.dataKey) : p.value}</span>
        </p>
      ))}
    </div>
  );
}
