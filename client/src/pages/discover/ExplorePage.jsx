import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, LayoutGrid, Loader2, LocateFixed, Map as MapIcon, MapPinOff, Search, SearchX, X } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button, Card, EmptyState, Skeleton } from '../../components/ui';
import ExploreMap from '../../components/map/ExploreMap';
import { ALL_CATEGORY, CATEGORIES, ISTANBUL_AREAS } from '../../utils/categories';
import BusinessCard from './BusinessCard';

const SORTS = [
  { value: 'nearest', label: 'Nearest' },
  { value: 'rating', label: 'Top rated' },
  { value: 'name', label: 'Name A–Z' },
];

function Navbar() {
  const { isAuthenticated } = useAuth();
  return (
    <nav className="sticky top-0 z-[1000] border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <CalendarCheck size={20} />
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">Mini-SaaS</span>
        </Link>
        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <Link to="/dashboard" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 sm:px-4">
                Business Login
              </Link>
              <Link to="/register" className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 sm:px-4">
                List Your Business
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

function AreaPicker({ onPick, onClose }) {
  return (
    <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-left">
      <div className="flex items-start gap-3">
        <MapPinOff size={18} className="mt-0.5 shrink-0 text-amber-600" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">We couldn't access your location</p>
          <p className="mt-0.5 text-sm text-slate-600">Pick an Istanbul area instead and we'll sort businesses by distance from there.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ISTANBUL_AREAS.map((a) => (
              <button
                key={a.name}
                type="button"
                onClick={() => onPick(a)}
                className="rounded-full border border-amber-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {a.name}
              </button>
            ))}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Dismiss" className="rounded-lg p-1 text-slate-400 hover:bg-amber-100 hover:text-slate-700">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
      <Skeleton className="h-40 rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <div className="flex justify-between pt-3">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-9 w-36" />
        </div>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  const toast = useToast();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('name');
  const [view, setView] = useState('list');
  const [origin, setOrigin] = useState(null); // { lat, lng, label }
  const [locating, setLocating] = useState(false);
  const [showAreas, setShowAreas] = useState(false);
  const [businesses, setBusinesses] = useState(null);
  const [failed, setFailed] = useState(false);
  const requestId = useRef(0);

  // Debounce the live search box.
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const id = ++requestId.current;
    const params = { sort };
    if (search) params.search = search;
    if (category !== 'all') params.category = category;
    if (origin) {
      params.lat = origin.lat;
      params.lng = origin.lng;
    }
    api
      .get('/public/businesses', { params })
      .then((res) => {
        if (id !== requestId.current) return;
        setFailed(false);
        setBusinesses(res.data.businesses);
      })
      .catch((err) => {
        if (id !== requestId.current) return;
        setFailed(true);
        setBusinesses((prev) => prev ?? []);
        toast.error(parseError(err).message);
      });
  }, [search, category, sort, origin, toast]);

  const applyOrigin = useCallback((point) => {
    setOrigin(point);
    setSort('nearest');
    setShowAreas(false);
  }, []);

  const findNearest = () => {
    if (!navigator.geolocation) {
      setShowAreas(true);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        applyOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'your location' });
        toast.success('Sorted by distance from your location.');
      },
      () => {
        setLocating(false);
        setShowAreas(true);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  };

  const clearOrigin = () => {
    setOrigin(null);
    if (sort === 'nearest') setSort('name');
  };

  const loading = businesses === null;
  const userPoint = useMemo(() => (origin ? { lat: origin.lat, lng: origin.lng } : null), [origin]);
  const hasFilters = Boolean(search || category !== 'all');
  const resetFilters = () => {
    setSearchInput('');
    setSearch('');
    setCategory('all');
  };

  const grid = (cols) => (
    <div className={`grid gap-5 ${cols}`}>
      {businesses.map((b) => (
        <BusinessCard key={b.slug} business={b} />
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-indigo-50/80 via-white to-white">
        <div aria-hidden="true" className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-200/30 blur-3xl" />
        <div aria-hidden="true" className="absolute -right-24 top-10 h-72 w-72 rounded-full bg-violet-200/30 blur-3xl" />
        <div className="relative mx-auto max-w-3xl px-4 pb-10 pt-12 text-center sm:pt-16">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Book the best local <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">services</span>, instantly
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-base text-slate-500 sm:text-lg">Barbers, clinics, dietitians, tailors and beauty studios across Istanbul — pick a time in a few taps.</p>

          <div className="mx-auto mt-8 flex max-w-2xl flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by business, area or service"
                aria-label="Search businesses"
                className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm text-slate-900 shadow-soft placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
            </div>
            <Button onClick={findNearest} loading={locating} icon={LocateFixed} className="h-12 rounded-xl px-5">
              Find Nearest to Me
            </Button>
          </div>

          {origin && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200">
              <LocateFixed size={14} className="text-indigo-600" /> Distances from <span className="font-semibold text-slate-900">{origin.label}</span>
              <button type="button" onClick={clearOrigin} aria-label="Clear location" className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X size={14} />
              </button>
            </p>
          )}
          {showAreas && <AreaPicker onPick={(a) => applyOrigin({ lat: a.lat, lng: a.lng, label: a.name })} onClose={() => setShowAreas(false)} />}
        </div>
      </section>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Category filter">
            {[ALL_CATEGORY, ...CATEGORIES].map((c) => {
              const Icon = c.icon;
              const active = category === c.value;
              return (
                <button
                  key={c.value}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setCategory(c.value)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                    active ? 'border-slate-900 bg-slate-900 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Icon size={15} /> {c.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-500">
              Sort
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value} disabled={s.value === 'nearest' && !origin}>
                    {s.label}
                    {s.value === 'nearest' && !origin ? ' (set location)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5" role="group" aria-label="View mode">
              {[
                { value: 'list', label: 'List', icon: LayoutGrid },
                { value: 'map', label: 'Split Map', icon: MapIcon },
              ].map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={view === value}
                  onClick={() => setView(value)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    view === value ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon size={15} /> {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!loading && !failed && (
          <p className="mb-4 text-sm text-slate-500" aria-live="polite">
            {businesses.length} {businesses.length === 1 ? 'business' : 'businesses'} found
          </p>
        )}

        {loading ? (
          <div className={`grid gap-5 sm:grid-cols-2 ${view === 'list' ? 'lg:grid-cols-3' : ''}`}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : businesses.length === 0 ? (
          <Card>
            <EmptyState
              icon={SearchX}
              title={failed ? 'Could not load businesses' : 'No businesses found'}
              description={failed ? 'Please check your connection and try again.' : 'Try a different search term or category.'}
              action={
                hasFilters && (
                  <Button variant="secondary" onClick={resetFilters}>
                    Clear filters
                  </Button>
                )
              }
            />
          </Card>
        ) : view === 'list' ? (
          grid('sm:grid-cols-2 lg:grid-cols-3')
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="order-2 lg:order-1">{grid('sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2')}</div>
            <div className="order-1 lg:order-2">
              <div className="sticky top-24 overflow-hidden rounded-2xl border border-slate-200/80 shadow-soft">
                <ExploreMap businesses={businesses} userPoint={userPoint} className="h-72 w-full lg:h-[calc(100vh-8rem)]" />
              </div>
            </div>
          </div>
        )}
        {locating && (
          <p className="mt-4 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 size={14} className="animate-spin" /> Waiting for your browser's location permission…
          </p>
        )}
      </main>

      <footer className="border-t border-slate-200/70 bg-white py-8 text-center text-sm text-slate-400">Mini-SaaS · Appointment &amp; customer management for local businesses</footer>
    </div>
  );
}
