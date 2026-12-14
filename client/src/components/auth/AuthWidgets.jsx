import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useGoogleOAuth } from '@react-oauth/google';
import { Store, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { GOOGLE_CLIENT_ID } from '../../utils/google';

const ROLES = [
  { value: 'customer', label: 'auth.roleCustomer', icon: User },
  { value: 'business', label: 'auth.roleBusiness', icon: Store },
];

/** Segmented Customer / Business switch. */
export function RoleTabs({ value, onChange }) {
  const { t } = useTranslation();
  return (
    <div role="tablist" aria-label={t('auth.accountType')} className="mb-7 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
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
          <Icon size={16} /> {t(label)}
        </button>
      ))}
    </div>
  );
}

export function OrDivider() {
  const { t } = useTranslation();
  return (
    <div className="my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-slate-400">
      <span className="h-px flex-1 bg-slate-200" /> {t('common.or')} <span className="h-px flex-1 bg-slate-200" />
    </div>
  );
}

// google.accounts.id.initialize() must run once per page load: calling it again (every GoogleSignIn mount, tab switch
// or prop change) makes GSI log "initialize() is called multiple times". The callback therefore reads the current
// handlers from this module-level ref, and only renderButton() runs when the button needs (re)drawing.
const gsiHandlers = { success: () => {}, error: () => {} };

function initGoogleOnce(clientId) {
  // The flag lives on window so it survives Vite HMR module reloads (a module variable would reset).
  if (window.__miniSaasGsiInitialized || !window.google?.accounts?.id) return;
  window.google.accounts.id.initialize({
    client_id: clientId,
    callback: (response) => (response?.credential ? gsiHandlers.success(response) : gsiHandlers.error()),
  });
  window.__miniSaasGsiInitialized = true;
}

/**
 * "Continue with Google" for customers. Hidden when no client id is configured.
 * The ID token goes to POST /auth/google; the app then issues its own JWT. Redirects are handled by the route guard.
 */
export function GoogleSignIn(props) {
  // The provider (and so useGoogleOAuth) only exists when a client id is configured.
  return GOOGLE_CLIENT_ID ? <GoogleSignInButton {...props} /> : null;
}

function GoogleSignInButton({ text = 'continue_with' }) {
  const { loginWithGoogle } = useAuth();
  const toast = useToast();
  const { t, i18n } = useTranslation();
  const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth();
  const ref = useRef(null);
  const buttonRef = useRef(null);
  const [width, setWidth] = useState(320);

  useLayoutEffect(() => {
    if (ref.current) setWidth(Math.min(400, Math.max(200, Math.floor(ref.current.offsetWidth))));
  }, []);

  gsiHandlers.success = async ({ credential }) => {
    try {
      await loginWithGoogle(credential);
      toast.success(t('auth.googleSuccess'));
    } catch (err) {
      toast.error(parseError(err).message);
    }
  };
  gsiHandlers.error = () => toast.error(t('auth.googleFailed'));

  useEffect(() => {
    if (!scriptLoadedSuccessfully || !buttonRef.current) return;
    initGoogleOnce(clientId);
    window.google.accounts.id.renderButton(buttonRef.current, { type: 'standard', theme: 'outline', size: 'large', text, shape: 'pill', width, locale: i18n.language });
  }, [scriptLoadedSuccessfully, clientId, text, width, i18n.language]);

  return (
    <>
      <div ref={ref} className="flex w-full justify-center">
        <div ref={buttonRef} />
      </div>
      <OrDivider />
    </>
  );
}
