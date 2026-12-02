import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock, Briefcase, Link2, ArrowRight } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, PageHeader, Skeleton } from '../../components/ui';
import BookingLink from '../../components/layout/BookingLink';

function Kpi({ icon: Icon, label, value, tone, loading, to }) {
  const tones = { indigo: 'bg-indigo-50 text-indigo-600', emerald: 'bg-emerald-50 text-emerald-600', slate: 'bg-slate-100 text-slate-600' };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon size={20} />
        </div>
        {to && (
          <Link to={to} aria-label={`Go to ${label}`} className="text-slate-400 hover:text-indigo-600">
            <ArrowRight size={18} />
          </Link>
        )}
      </div>
      <p className="mt-4 text-sm text-slate-500">{label}</p>
      {loading ? <Skeleton className="mt-1.5 h-8 w-16" /> : <p className="mt-0.5 text-3xl font-bold text-slate-900">{value}</p>}
    </Card>
  );
}

export default function DashboardPage() {
  const { user, business } = useAuth();
  const toast = useToast();
  const [data, setData] = useState({ services: null, days: null });

  useEffect(() => {
    Promise.all([api.get('/business/services'), api.get('/business/schedule')])
      .then(([s, d]) => setData({ services: s.data.services, days: d.data.days }))
      .catch((err) => toast.error(parseError(err).message));
  }, [toast]);

  const loading = data.services === null;
  const openDays = data.days?.filter((d) => d.isOpen).length ?? 0;

  return (
    <>
      <PageHeader title={`Welcome, ${user.name.split(' ')[0]}`} description={`Here is an overview of ${business.name}.`} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Kpi icon={Briefcase} label="Active services" value={data.services?.length} tone="indigo" loading={loading} to="/dashboard/services" />
        <Kpi icon={Clock} label="Open days per week" value={openDays} tone="emerald" loading={loading} to="/dashboard/working-hours" />
        <Kpi icon={CalendarDays} label="Upcoming appointments" value="Soon" tone="slate" loading={false} />
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Link2 size={22} />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">Share your booking page</h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">
                Send this link to your clients (Instagram bio, WhatsApp, Google profile) so they can book on their own.
              </p>
            </div>
          </div>
          <div className="w-full rounded-xl bg-slate-900 p-3 sm:w-72 sm:shrink-0">
            <BookingLink compact />
          </div>
        </div>
      </Card>

      {!loading && data.services.length === 0 && (
        <Card className="mt-6 border-indigo-100 bg-indigo-50/50 p-5 text-sm text-indigo-900">
          <strong className="font-semibold">Next step:</strong> add your first service so clients have something to book.{' '}
          <Link to="/dashboard/services" className="font-semibold underline">
            Add a service
          </Link>
        </Card>
      )}
    </>
  );
}
