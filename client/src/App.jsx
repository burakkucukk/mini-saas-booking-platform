import { useEffect, useState } from 'react';
import { CalendarCheck, Database, Loader2, XCircle } from 'lucide-react';
import api from './api/client';

// Phase 1 placeholder: verifies the client -> API -> database chain works.
export default function App() {
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    api
      .get('/health')
      .then(({ data }) => setState({ status: 'ok', data }))
      .catch(() => setState({ status: 'error' }));
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-soft">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white">
          <CalendarCheck size={26} />
        </div>
        <h1 className="text-2xl font-bold">Mini-SaaS</h1>
        <p className="mt-1 text-sm text-slate-500">Appointment & Customer Management Platform</p>

        <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm">
          {state.status === 'loading' && (
            <>
              <Loader2 size={16} className="animate-spin text-slate-400" /> Checking API connection...
            </>
          )}
          {state.status === 'ok' && (
            <>
              <Database size={16} className="text-emerald-600" />
              <span className="font-medium text-emerald-700">API and database connected</span>
            </>
          )}
          {state.status === 'error' && (
            <>
              <XCircle size={16} className="text-rose-600" />
              <span className="font-medium text-rose-700">Cannot reach the API</span>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
