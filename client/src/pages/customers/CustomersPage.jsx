import { useEffect, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Avatar, Card, Drawer, EmptyState, PageHeader, Skeleton } from '../../components/ui';
import { formatDate } from '../../utils/dates';
import { formatMobile } from '../../utils/phone';
import CustomerDetail from './CustomerDetail';

const DESKTOP_QUERY = '(min-width: 1024px)';

function useIsDesktop() {
  const [matches, setMatches] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = (e) => setMatches(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return matches;
}

function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export default function CustomersPage() {
  const toast = useToast();
  const { t } = useTranslation();
  const isDesktop = useIsDesktop();
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const [customers, setCustomers] = useState(null);
  const [selectedPhone, setSelectedPhone] = useState(null);
  const [history, setHistory] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/business/customers', { params: { search: term || undefined } })
      .then((res) => {
        if (cancelled) return;
        setCustomers(res.data.customers);
        // Desktop keeps a customer selected so the detail panel is never empty.
        setSelectedPhone((current) => (res.data.customers.some((c) => c.phone === current) ? current : res.data.customers[0]?.phone ?? null));
      })
      .catch((err) => {
        if (cancelled) return;
        toast.error(parseError(err).message);
        setCustomers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [term, toast]);

  useEffect(() => {
    if (!selectedPhone) return undefined;
    let cancelled = false;
    setHistory(null);
    api
      .get(`/business/customers/${encodeURIComponent(selectedPhone)}/appointments`)
      .then((res) => !cancelled && setHistory(res.data.appointments))
      .catch((err) => {
        if (cancelled) return;
        toast.error(parseError(err).message);
        setHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPhone, toast]);

  const selected = customers?.find((c) => c.phone === selectedPhone) ?? null;
  const pick = (phone) => {
    setSelectedPhone(phone);
    if (!isDesktop) setMobileOpen(true);
  };

  return (
    <>
      <PageHeader title={t('customers.title')} description={t('customers.description')} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_25rem] xl:grid-cols-[minmax(0,1fr)_27rem]">
        <Card className="overflow-hidden border-slate-200/80">
          <div className="border-b border-slate-100 p-3 sm:p-4">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('customers.searchPlaceholder')}
                aria-label={t('customers.searchLabel')}
                className="block w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {customers === null ? (
            <div className="space-y-3 p-4">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : customers.length === 0 ? (
            <EmptyState
              icon={Users}
              title={term ? t('customers.noMatchTitle') : t('customers.emptyTitle')}
              description={term ? t('customers.noMatchHint') : t('customers.emptyHint')}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <thead className="bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">{t('customers.customer')}</th>
                    <th className="px-4 py-2.5">{t('customers.lastVisit')}</th>
                    <th className="px-4 py-2.5">{t('customers.upcoming')}</th>
                    <th className="px-4 py-2.5 text-right">{t('customers.bookings')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((c) => {
                    const active = c.phone === selectedPhone;
                    return (
                      <tr
                        key={c.phone}
                        onClick={() => pick(c.phone)}
                        className={`cursor-pointer transition ${active && isDesktop ? 'bg-indigo-50/60' : 'hover:bg-slate-50'}`}
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              pick(c.phone);
                            }}
                            aria-pressed={active}
                            className="flex items-center gap-3 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                          >
                            <Avatar name={c.name} seed={c.phone} size="sm" />
                            <span className="min-w-0">
                              <span className="block truncate font-semibold text-slate-900">{c.name}</span>
                              <span className="block text-xs text-slate-500">{formatMobile(c.phone)}</span>
                            </span>
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">{c.lastVisit ? formatDate(c.lastVisit) : '—'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">{c.nextBooking ? formatDate(c.nextBooking) : '—'}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">{c.totalAppointments}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Desktop: sticky detail panel next to the table. */}
        <div className="hidden lg:block">
          <Card className="sticky top-6 max-h-[calc(100vh-3rem)] self-start overflow-y-auto border-slate-200/80 p-5">
            {selected ? (
              <CustomerDetail customer={selected} history={history} />
            ) : (
              <EmptyState icon={Users} title={t('customers.selectTitle')} description={t('customers.selectHint')} />
            )}
          </Card>
        </div>
      </div>

      {/* Mobile: the same detail in a drawer. */}
      <Drawer open={mobileOpen && !isDesktop && Boolean(selected)} onClose={() => setMobileOpen(false)} title={t('customers.detailsTitle')}>
        {selected && <CustomerDetail customer={selected} history={history} />}
      </Drawer>
    </>
  );
}
