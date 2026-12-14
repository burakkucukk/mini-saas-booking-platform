import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, MapPin, Save, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button, Card, Input, PageHeader, Skeleton } from '../../components/ui';
import LocationPicker from '../../components/map/LocationPicker';
import { ACCENT_PRESETS, CATEGORIES } from '../../utils/categories';
import PhotoGalleryManager from './PhotoGalleryManager';
import ChangePasswordCard from '../../components/account/ChangePasswordCard';
import PhonePreview from './PhonePreview';

const toForm = (b) => ({
  name: b.name,
  category: b.category,
  address: b.address || '',
  phone: b.phone || '',
  bio: b.bio || '',
  latitude: b.latitude ?? null,
  longitude: b.longitude ?? null,
  accentColor: b.accentColor,
});

function Section({ title, description, children }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </Card>
  );
}

function SettingsSkeleton() {
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-56 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="mx-auto hidden h-[620px] w-[300px] rounded-[2.75rem] xl:block" />
    </div>
  );
}

export default function SettingsPage() {
  const toast = useToast();
  const { t } = useTranslation();
  const { updateBusiness } = useAuth();
  const [saved, setSaved] = useState(null); // last persisted profile
  const [form, setForm] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [services, setServices] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try {
      const [profile, svc] = await Promise.all([api.get('/business/profile'), api.get('/business/services')]);
      setSaved(toForm(profile.data.business));
      setForm(toForm(profile.data.business));
      setPhotos(profile.data.business.photos || []);
      setServices(svc.data.services);
    } catch (err) {
      toast.error(parseError(err).message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = useMemo(() => form && saved && JSON.stringify(form) !== JSON.stringify(saved), [form, saved]);
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const location = form && form.latitude != null && form.longitude != null ? { lat: Number(form.latitude), lng: Number(form.longitude) } : null;

  const preview = useMemo(() => (form ? { ...form, photos, coverImageUrl: photos[0]?.imageUrl || null, name: form.name.trim() } : null), [form, photos]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const { data } = await api.put('/business/profile', form);
      const next = toForm(data.business);
      setSaved(next);
      setForm(next);
      updateBusiness({ name: data.business.name });
      toast.success(t('settings.saved'));
    } catch (err) {
      const { status, message, fields } = parseError(err);
      if (status === 400) setErrors(fields);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  /** Runs one gallery request and replaces the local photo list with the server's ordered result. */
  const mutatePhotos = async (request, successKey) => {
    setUploading(true);
    try {
      const { data } = await request();
      setPhotos(data.business.photos || []);
      toast.success(t(successKey));
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const uploadPhotos = (files) => {
    const body = new FormData();
    files.forEach((f) => body.append('photos', f));
    return mutatePhotos(() => api.post('/business/photos', body), 'settings.photosUploaded');
  };
  /** Optimistic reorder: the list (and the live preview) update instantly, and roll back if the server refuses. */
  const reorderPhotos = async (nextPhotos) => {
    const previous = photos;
    setPhotos(nextPhotos);
    setUploading(true);
    try {
      const { data } = await api.patch('/business/photos/reorder', { photoIds: nextPhotos.map((p) => p.id) });
      setPhotos(data.business.photos || nextPhotos);
      toast.success(t('settings.photoReordered'));
    } catch (err) {
      setPhotos(previous);
      toast.error(parseError(err).message);
    } finally {
      setUploading(false);
    }
  };
  const setCover = (id) => mutatePhotos(() => api.patch(`/business/photos/${id}/cover`), 'settings.coverUpdated');
  const removePhoto = (id) => mutatePhotos(() => api.delete(`/business/photos/${id}`), 'settings.photoRemoved');

  return (
    <>
      <PageHeader
        title={t('settings.title')}
        description={t('settings.description')}
        action={
          form && (
            <Button type="submit" form="profile-form" icon={Save} loading={saving} disabled={!dirty}>
              {t('common.saveChanges')}
            </Button>
          )
        }
      />

      {!form ? (
        <SettingsSkeleton />
      ) : (
        <>
        <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
          <form id="profile-form" onSubmit={save} noValidate className="space-y-6">
            <Section title={t('settings.basicTitle')} description={t('settings.basicDescription')}>
              <Input label={t('auth.register.businessName')} value={form.name} onChange={set('name')} error={errors.name} maxLength={150} required />
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-slate-700">{t('settings.category')}</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CATEGORIES.map((c) => {
                    const Icon = c.icon;
                    const active = form.category === c.value;
                    return (
                      <button
                        key={c.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setForm((f) => ({ ...f, category: c.value }))}
                        className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                          active ? 'border-indigo-500 bg-indigo-50/60 text-indigo-700 ring-1 ring-indigo-500' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <Icon size={16} /> {c.label}
                      </button>
                    );
                  })}
                </div>
                {errors.category && <p className="mt-1 text-xs font-medium text-rose-600">{errors.category}</p>}
              </fieldset>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label={t('booking.phone')} type="tel" value={form.phone} onChange={set('phone')} error={errors.phone} placeholder="+90 216 555 01 42" maxLength={30} />
                <Input label={t('account.address')} value={form.address} onChange={set('address')} error={errors.address} placeholder={t('settings.addressPlaceholder')} maxLength={300} />
              </div>
              <div>
                <label htmlFor="bio" className="mb-1.5 block text-sm font-medium text-slate-700">
                  {t('settings.about')}
                </label>
                <textarea
                  id="bio"
                  rows={4}
                  maxLength={1000}
                  value={form.bio}
                  onChange={set('bio')}
                  placeholder={t('settings.aboutPlaceholder')}
                  className="block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
                <div className="mt-1 flex justify-between text-xs">
                  <span className="font-medium text-rose-600">{errors.bio}</span>
                  <span className="text-slate-400">{form.bio.length}/1000</span>
                </div>
              </div>
            </Section>

            <Section title={t('settings.brandingTitle')} description={t('settings.brandingDescription')}>
              <div>
                <PhotoGalleryManager photos={photos} busy={uploading} onUpload={uploadPhotos} onSetCover={setCover} onReorder={reorderPhotos} onRemove={removePhoto} onInvalid={(m) => toast.error(m)} />
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">{t('settings.brandColour')}</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {ACCENT_PRESETS.map((c) => {
                    const active = form.accentColor.toLowerCase() === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-label={t('settings.useColour', { color: c })}
                        aria-pressed={active}
                        onClick={() => setForm((f) => ({ ...f, accentColor: c }))}
                        style={{ backgroundColor: c }}
                        className={`flex h-9 w-9 items-center justify-center rounded-full text-white shadow-sm ring-offset-2 transition hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${active ? 'ring-2 ring-slate-900' : ''}`}
                      >
                        {active && <Check size={16} />}
                      </button>
                    );
                  })}
                  <label className="ml-1 flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-3 text-sm font-medium text-slate-600 transition focus-within:ring-2 focus-within:ring-indigo-500 hover:border-slate-300">
                    <input
                      type="color"
                      value={form.accentColor}
                      onChange={(e) => setForm((f) => ({ ...f, accentColor: e.target.value.toLowerCase() }))}
                      aria-label={t('settings.customColourAria')}
                      className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
                    />
                    {t('settings.custom')}
                    <span className="font-mono text-xs uppercase text-slate-400">{form.accentColor}</span>
                  </label>
                </div>
                {errors.accentColor && <p className="mt-1 text-xs font-medium text-rose-600">{errors.accentColor}</p>}
              </div>
            </Section>

            <Section title={t('settings.locationTitle')} description={t('settings.locationDescription')}>
              <LocationPicker value={location} color={form.accentColor} onChange={({ lat, lng }) => setForm((f) => ({ ...f, latitude: lat, longitude: lng }))} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm text-slate-600">
                  <MapPin size={15} className="text-slate-400" />
                  {location ? (
                    <span className="font-mono text-xs">
                      {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                    </span>
                  ) : (
                    t('settings.noLocation')
                  )}
                </p>
                {location && (
                  <Button type="button" variant="ghost" className="text-sm" onClick={() => setForm((f) => ({ ...f, latitude: null, longitude: null }))}>
                    {t('explore.clearLocation')}
                  </Button>
                )}
              </div>
              {errors.latitude && <p className="text-xs font-medium text-rose-600">{errors.latitude}</p>}
            </Section>

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-100/70 px-5 py-3.5 text-sm text-slate-500 xl:hidden">
              <span className="flex items-center gap-2">
                <Store size={16} /> {t('settings.previewNote')}
              </span>
            </div>
          </form>

          <aside className="hidden xl:sticky xl:top-8 xl:block">
            <PhonePreview business={preview} services={services} />
          </aside>
        </div>
        <div className="mt-8 xl:max-w-[calc(100%-372px)]">
          <ChangePasswordCard />
        </div>
        </>
      )}
    </>
  );
}
