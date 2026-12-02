const id = import.meta.env.VITE_GOOGLE_CLIENT_ID;

// A placeholder from .env.example counts as "not configured".
export const GOOGLE_CLIENT_ID = id && id !== 'your-google-client-id' ? id : '';
