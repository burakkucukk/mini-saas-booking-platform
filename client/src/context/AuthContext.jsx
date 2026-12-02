import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { tokenStorage } from '../api/client';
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

  const login = useCallback(async (email, password) => persist((await api.post('/auth/login', { email, password })).data), [persist]);
  const register = useCallback(async (payload) => persist((await api.post('/auth/register', payload)).data), [persist]);

  /** Keeps the cached business (sidebar name, booking link) in sync after a profile edit. */
  const updateBusiness = useCallback((patch) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, business: { ...prev.business, ...patch } };
      localStorage.setItem(SESSION_KEY, JSON.stringify({ user: next.user, business: next.business }));
      return next;
    });
  }, []);

  // The API client fires this when a protected call returns 401.
  useEffect(() => {
    const onExpired = (e) => {
      logout();
      toast.info(e.detail || 'Your session has expired. Please sign in again.');
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [logout, toast]);

  const value = useMemo(
    () => ({ user: session?.user ?? null, business: session?.business ?? null, isAuthenticated: Boolean(session), login, register, logout, updateBusiness }),
    [session, login, register, logout, updateBusiness]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
