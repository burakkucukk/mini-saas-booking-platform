import { useParams } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';

// Placeholder: the real mobile-first booking flow is built in Phase 3.
export default function BookingPage() {
  const { slug } = useParams();
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-soft">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <CalendarClock size={26} />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Online booking is coming soon</h1>
        <p className="mt-2 text-sm text-slate-500">
          The booking page for <span className="font-mono text-slate-700">{slug}</span> will be available shortly.
        </p>
      </div>
    </main>
  );
}
