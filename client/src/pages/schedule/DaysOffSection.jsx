import { useCallback, useEffect, useState } from 'react';
import { CalendarOff, Palmtree, Plus, Trash2 } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Avatar, Badge, Button, Card, EmptyState, Field, Input, Skeleton } from '../../components/ui';

const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatDay = (str) => {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
};

const EMPTY_FORM = { date: '', staffId: '', reason: '' };

export default function DaysOffSection() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [staff, setStaff] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [days, members] = await Promise.all([api.get('/business/blocked-dates'), api.get('/business/staff')]);
      setItems(days.data.blockedDates);
      setStaff(members.data.staff);
    } catch (err) {
      setItems([]);
      toast.error(parseError(err).message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      await api.post('/business/blocked-dates', { date: form.date, staffId: form.staffId || null, reason: form.reason });
      toast.success('Day off added.');
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      const { message, code, fields } = parseError(err);
      setErrors(fields);
      if (code !== 'VALIDATION_ERROR') toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item) => {
    setRemovingId(item.id);
    try {
      await api.delete(`/business/blocked-dates/${item.id}`);
      toast.success('Day off removed.');
      load();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section className="mt-10" aria-labelledby="days-off-title">
      <div className="mb-4">
        <h2 id="days-off-title" className="text-lg font-semibold tracking-tight text-slate-900">
          Days Off &amp; Holidays
        </h2>
        <p className="mt-1 text-sm text-slate-500">Close the whole business or a single staff member for a day. No slots are offered on those dates.</p>
      </div>

      <Card className="border-slate-200/80 p-4 sm:p-5">
        <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[11rem_13rem_1fr_auto] lg:items-start">
          <Input label="Date" type="date" min={todayStr()} value={form.date} onChange={set('date')} error={errors.date} />
          <Field label="Applies to" error={errors.staffId}>
            {(id) => (
              <select
                id={id}
                value={form.staffId}
                onChange={set('staffId')}
                className="block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                <option value="">Entire business</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.isActive ? '' : ' (inactive)'}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Input label="Reason" placeholder="e.g. Public holiday, annual leave" maxLength={200} value={form.reason} onChange={set('reason')} error={errors.reason} />
          <div className="sm:col-span-2 lg:col-span-1 lg:pt-[1.75rem]">
            <Button type="submit" icon={Plus} loading={saving} className="w-full">
              Add day off
            </Button>
          </div>
        </form>
      </Card>

      <Card className="mt-4 border-slate-200/80">
        {items === null ? (
          <div className="divide-y divide-slate-100">
            {[0, 1].map((i) => (
              <div key={i} className="flex items-center gap-4 p-4">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <Skeleton className="h-4 w-48" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState icon={CalendarOff} title="No upcoming days off" description="Holidays and staff leave you add above will show up here." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-4 p-4 sm:px-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Palmtree size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">{formatDay(item.date)}</p>
                  <p className="truncate text-sm text-slate-500">{item.reason || 'No reason given'}</p>
                </div>
                {item.staffId ? (
                  <span className="hidden items-center gap-2 sm:flex">
                    <Avatar name={item.staffName} seed={item.staffId} size="sm" />
                    <span className="text-sm text-slate-600">{item.staffName}</span>
                  </span>
                ) : (
                  <Badge tone="amber">Entire business</Badge>
                )}
                <button
                  onClick={() => remove(item)}
                  disabled={removingId === item.id}
                  aria-label={`Remove day off on ${formatDay(item.date)}`}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
