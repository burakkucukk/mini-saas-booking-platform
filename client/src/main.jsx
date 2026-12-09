import React from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import './i18n';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import App from './App.jsx';
import { GOOGLE_CLIENT_ID } from './utils/google';
import './index.css';

// Without a client id the provider is skipped and the Google button is hidden; the rest of the app works unchanged.
const app = GOOGLE_CLIENT_ID ? <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}><App /></GoogleOAuthProvider> : <App />;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>{app}</ErrorBoundary>
  </React.StrictMode>
);
