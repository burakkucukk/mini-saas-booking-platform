import { Component } from 'react';
import { AlertTriangle, Home, RotateCw } from 'lucide-react';
import i18n from '../i18n';

/** Catches unexpected render errors so users get a recovery card instead of a blank screen. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled render error:', error, info?.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    // Uses the i18n instance directly: this component sits outside the router and any React context.
    const t = (key) => i18n.t(key);
    return (
      <main role="alert" className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-soft">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertTriangle size={28} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{t('errorBoundary.title')}</h1>
          <p className="mt-2 text-sm text-slate-500">{t('errorBoundary.description')}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              <RotateCw size={16} /> {t('errorBoundary.reload')}
            </button>
            <a
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              <Home size={16} /> {t('errorBoundary.goHome')}
            </a>
          </div>
        </div>
      </main>
    );
  }
}
