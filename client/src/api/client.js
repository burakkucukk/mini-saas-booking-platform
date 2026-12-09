import axios from 'axios';
import i18n from '../i18n';

const TOKEN_KEY = 'minisaas.token';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// All requests go through the Vite dev proxy (/api -> http://localhost:5000).
const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired/invalid token on a protected call signs the user out (AuthContext listens for this event).
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const isAuthCall = error.config?.url?.startsWith('/auth/');
    if (error.response?.data?.error?.code === 'BUSINESS_SUSPENDED') window.dispatchEvent(new CustomEvent('business:suspended'));
    if (error.response?.status === 401 && !isAuthCall && tokenStorage.get()) {
      window.dispatchEvent(new CustomEvent('auth:expired', { detail: error.response.data?.error?.message }));
    }
    return Promise.reject(error);
  }
);

// A few server errors share a generic code (e.g. UNAUTHORIZED), so they are recognised by their exact message.
const SERVER_MESSAGE_CODES = { 'Invalid email or password.': 'INVALID_CREDENTIALS' };

/** Normalises an axios error into { message, code, status, fields }. */
export function parseError(error) {
  const data = error.response?.data?.error;
  // Known backend codes are shown in the active language; unknown ones fall back to the server's own message.
  const code = SERVER_MESSAGE_CODES[data?.message] || data?.code;
  const known = code && i18n.exists(`errors.codes.${code}`) ? i18n.t(`errors.codes.${code}`) : null;
  return {
    status: error.response?.status,
    code: data?.code,
    message: known || data?.message || (error.response ? i18n.t('errors.generic') : i18n.t('errors.network')),
    fields: data?.details || {},
  };
}

export default api;
