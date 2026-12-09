import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { tokenStorage } from '../api/client';
import { useTranslation } from 'react-i18next';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);
const SESSION_KEY = 'minisaas.session';

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw && tokenStorage.get() ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const toast = useToast();
  const { t } = useTranslation();
  const [session, setSession] = useState(loadSession); // { user, business }

  const persist = useCallback(({ token, user, business }) => {
    tokenStorage.set(token);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user, business }));
    setSession({ user, business });
  }, []);

  const logout = useCallback(() => {
    tokenStorage.clear();
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
  }, []);

  // Every auth call returns the session so callers can route by role.
  const authenticate = useCallback(
    async (path, payload) => {
      const { data } = await api.post(path, payload);
      persist(data);
      return data;
    },
    [persist]
  );
  const login = useCallback((email, password) => authenticate('/auth/login', { email, password }), [authenticate]);
  const register = useCallback((payload) => authenticate('/auth/register', payload), [authenticate]);
  const registerCustomer = useCallback((payload) => authenticate('/auth/customer/register', payload), [authenticate]);
  const loginWithGoogle = useCallback((credential) => authenticate('/auth/google', { credential }), [authenticate]);

  /** Keeps the cached business (sidebar name, booking link) in sync after a profile edit. */
  const updateBusiness = useCallback((patch) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, business: { ...prev.business, ...patch } };
      localStorage.setItem(SESSION_KEY, JSON.stringify({ user: next.user, business: next.business }));
      return next;
    });
  }, []);

  // The API client fires this when the platform suspends the signed-in business.
  useEffect(() => {
    const onSuspended = () => updateBusiness({ status: 'suspended' });
    window.addEventListener('business:suspended', onSuspended);
    return () => window.removeEventListener('business:suspended', onSuspended);
  }, [updateBusiness]);

  // The API client fires this when a protected call returns 401.
  useEffect(() => {
    const onExpired = (e) => {
      logout();
      toast.info(t('errors.sessionExpired'));
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [logout, toast, t]);

  const value = useMemo(
    () => ({ user: session?.user ?? null, business: session?.business ?? null, isAuthenticated: Boolean(session), isOwner: session?.user.role === 'owner', isCustomer: session?.user.role === 'customer', isSuperAdmin: session?.user.role === 'super_admin', login, register, registerCustomer, loginWithGoogle, logout, updateBusiness }),
    [session, login, register, registerCustomer, loginWithGoogle, logout, updateBusiness]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
