import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronDown, MousePointerClick, ShieldCheck, Store, User } from 'lucide-react';
import { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import AuthShell from '../../components/layout/AuthShell';
import { GoogleSignIn, RoleTabs } from '../../components/auth/AuthWidgets';
import { Button, Input, PasswordInput } from '../../components/ui';

const DEMO_PASSWORD = 'Demo1234!';
const DEMO_ACCOUNTS = [
  { role: 'business', email: 'barber@demo.com', label: 'Classic Cuts Barbershop', hint: 'Business · Barber' },
  { role: 'business', email: 'dietitian@demo.com', label: 'Balance Nutrition Clinic', hint: 'Business · Dietitian' },
  { role: 'customer', email: 'customer@demo.com', label: 'Deniz Kaya', hint: 'Customer' },
  { role: 'business', email: 'admin@demo.com', label: 'Platform Admin', hint: 'Super Admin', admin: true },
];

function DemoAccounts({ onPick }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
      >
        <span className="flex items-center gap-2">
          <MousePointerClick size={16} className="text-indigo-600" /> Demo Accounts (Quick Fill)
        </span>
        <ChevronDown size={16} className={`text-slate-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="divide-y divide-slate-200/80 border-t border-slate-200">
          {DEMO_ACCOUNTS.map((a) => (
            <li key={a.email}>
              <button type="button" onClick={() => onPick(a)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-white focus:outline-none focus-visible:bg-white">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 ring-1 ring-slate-200">
                  {a.admin ? <ShieldCheck size={15} /> : a.role === 'business' ? <Store size={15} /> : <User size={15} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-800">{a.email}</span>
                  <span className="block truncate text-xs text-slate-500">{a.hint} · {a.label}</span>
                </span>
                <span className="text-xs font-semibold text-indigo-600">Fill</span>
              </button>
            </li>
          ))}
          <li className="bg-white/60 px-4 py-2 text-xs text-slate-500">
            Password for all demo accounts: <span className="font-mono font-semibold text-slate-700">{DEMO_PASSWORD}</span>
          </li>
        </ul>
      )}
    </div>
  );
}

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('role') === 'business' ? 'business' : 'customer');
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const isBusiness = role === 'business';
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    try {
      await login(form.email, form.password);
      toast.success('Welcome back!');
      // The route guard redirects to the right page for the signed-in role.
    } catch (err) {
      const { message, fields } = parseError(err);
      setErrors(fields);
      toast.error(message);
      setLoading(false);
    }
  };

  const fillDemo = (account) => {
    setRole(account.role);
    setForm({ email: account.email, password: DEMO_PASSWORD });
    setErrors({});
  };

  return (
    <AuthShell
      title={isBusiness ? 'Sign in to your business' : 'Welcome back'}
      subtitle={isBusiness ? 'Manage your appointments, services and customers.' : 'Sign in to manage your bookings and favorite places.'}
      footer={
        <>
          New here?{' '}
          <Link to={`/register?role=${role}`} className="font-semibold text-indigo-600 hover:text-indigo-700">
            {isBusiness ? 'Create a free business account' : 'Create a customer account'}
          </Link>
        </>
      }
    >
      <RoleTabs value={role} onChange={setRole} />
      {!isBusiness && <GoogleSignIn text="signin_with" />}
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Input label="Email" type="email" autoComplete="email" placeholder={isBusiness ? 'you@business.com' : 'you@example.com'} value={form.email} onChange={set('email')} error={errors.email} />
        <PasswordInput label="Password" autoComplete="current-password" placeholder="Your password" value={form.password} onChange={set('password')} error={errors.password} />
        <Button type="submit" loading={loading} className="w-full">
          Sign in
        </Button>
      </form>
      <DemoAccounts onPick={fillDemo} />
    </AuthShell>
  );
}
