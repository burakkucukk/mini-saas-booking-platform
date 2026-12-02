import { useLayoutEffect, useRef, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { Store, User } from 'lucide-react';
import { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { GOOGLE_CLIENT_ID } from '../../utils/google';

const ROLES = [
  { value: 'customer', label: 'Customer', icon: User },
  { value: 'business', label: 'Business', icon: Store },
];

/** Segmented Customer / Business switch. */
export function RoleTabs({ value, onChange }) {
  return (
    <div role="tablist" aria-label="Account type" className="mb-7 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
      {ROLES.map(({ value: v, label, icon: Icon }) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          onClick={() => onChange(v)}
          className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
            value === v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Icon size={16} /> {label}
        </button>
      ))}
    </div>
  );
}

export function OrDivider() {
  return (
    <div className="my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-slate-400">
      <span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" />
    </div>
  );
}

/**
 * "Continue with Google" for customers. Hidden when no client id is configured.
 * The ID token goes to POST /auth/google; the app then issues its own JWT. Redirects are handled by the route guard.
 */
export function GoogleSignIn({ text = 'continue_with' }) {
  const { loginWithGoogle } = useAuth();
  const toast = useToast();
  const ref = useRef(null);
  const [width, setWidth] = useState(320);

  useLayoutEffect(() => {
    if (ref.current) setWidth(Math.min(400, Math.max(200, Math.floor(ref.current.offsetWidth))));
  }, []);

  if (!GOOGLE_CLIENT_ID) return null;

  const onSuccess = async ({ credential }) => {
    try {
      await loginWithGoogle(credential);
      toast.success('Signed in with Google. Welcome!');
    } catch (err) {
      toast.error(parseError(err).message);
    }
  };

  return (
    <>
      <div ref={ref} className="flex w-full justify-center">
        <GoogleLogin onSuccess={onSuccess} onError={() => toast.error('Google sign-in was cancelled or failed.')} text={text} shape="pill" width={String(width)} />
      </div>
      <OrDivider />
    </>
  );
}
