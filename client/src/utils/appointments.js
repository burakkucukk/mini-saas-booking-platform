import i18n from '../i18n';

// Shared presentation rules for appointment statuses and staff colours.
export const STATUS_META = {
  confirmed: {
    get label() {
      return i18n.t('status.confirmed');
    },
    tone: 'indigo',
    block: 'bg-indigo-50 text-indigo-900 hover:bg-indigo-100',
    dot: 'bg-indigo-500',
    chip: 'bg-indigo-50 text-indigo-700',
  },
  completed: {
    get label() {
      return i18n.t('status.completed');
    },
    tone: 'emerald',
    block: 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
    dot: 'bg-emerald-500',
    chip: 'bg-emerald-50 text-emerald-700',
  },
  cancelled: {
    get label() {
      return i18n.t('status.cancelled');
    },
    tone: 'rose',
    block: 'bg-rose-50 text-rose-900/70 hover:bg-rose-100',
    dot: 'bg-rose-500',
    chip: 'bg-rose-50 text-rose-700',
  },
  no_show: {
    get label() {
      return i18n.t('status.no_show');
    },
    tone: 'amber',
    block: 'bg-amber-50 text-amber-900 hover:bg-amber-100',
    dot: 'bg-amber-500',
    chip: 'bg-amber-50 text-amber-700',
  },
};

export const STATUS_OPTIONS = Object.entries(STATUS_META).map(([value, meta]) => ({ value, get label() { return meta.label; } }));

// Staff are tinted by their position in the (stable, id-ordered) staff list.
const STAFF_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6', '#14b8a6', '#f43f5e'];

export function staffColorMap(staff) {
  return Object.fromEntries(staff.map((s, i) => [s.id, STAFF_COLORS[i % STAFF_COLORS.length]]));
}
