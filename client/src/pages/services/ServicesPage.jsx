import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, Briefcase, Timer, Trash2 } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import PlanLimitBanner from '../../components/billing/PlanLimitBanner';
import { Button, Card, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Skeleton } from '../../components/ui';
import { formatDuration, formatPrice } from '../../utils/format';

const EMPTY_FORM = { title: '', durationMin: '30', price: '' };

function ServiceModal({ open, service, onClose, onSaved, onLimit }) {
  const toast = useToast();
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const editing = Boolean(service);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(service ? { title: service.title, durationMin: String(service.durationMin), price: String(service.price) } : EMPTY_FORM);
  }, [open, service]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const payload = { title: form.title, durationMin: form.durationMin, price: form.price };
      if (editing) await api.put(`/business/services/${service.id}`, payload);
      else await api.post('/business/services', payload);
      toast.success(editing ? t('services.updated') : t('services.added'));
      onSaved();
    } catch (err) {
      const { message, code, fields } = parseError(err);
      if (code === 'PLAN_LIMIT_REACHED') return onLimit(message);
      setErrors(fields);
      if (code !== 'VALIDATION_ERROR') toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? t('services.editTitle') : t('services.addTitle')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label={t('services.name')} placeholder={t('services.namePlaceholder')} value={form.title} onChange={set('title')} error={errors.title} autoFocus />
        <div className="grid grid-cols-2 gap-4">
          <Input label={t('services.duration')} type="number" inputMode="numeric" min="5" step="5" value={form.durationMin} onChange={set('durationMin')} error={errors.durationMin} />
          <Input label={t('services.price')} type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" value={form.price} onChange={set('price')} error={errors.price} />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? t('common.saveChanges') : t('services.add')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ListSkeleton() {
  return (
    <Card className="divide-y divide-slate-100">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center justify-between p-5">
          <div className="space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-8 w-20" />
        </div>
      ))}
    </Card>
  );
}

export default function ServicesPage() {
  const toast = useToast();
  const { t } = useTranslation();
  const [services, setServices] = useState(null);
  const [modal, setModal] = useState({ open: false, service: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [limitMessage, setLimitMessage] = useState('');

  const load = useCallback(async () => {
    try {
      setServices((await api.get('/business/services')).data.services);
    } catch (err) {
      setServices([]);
      toast.error(parseError(err).message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/business/services/${toDelete.id}`);
      toast.success(t('services.deleted'));
      setToDelete(null);
      load();
    } catch (err) {
      toast.error(parseError(err).message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const openAdd = () => setModal({ open: true, service: null });
  const closeModal = () => setModal((m) => ({ ...m, open: false }));

  return (
    <>
      <PageHeader
        title={t('services.title')}
        description={t('services.description')}
        action={services?.length > 0 && <Button icon={Plus} onClick={openAdd}>{t('services.add')}</Button>}
      />

      {limitMessage && <PlanLimitBanner message={limitMessage} onDismiss={() => setLimitMessage('')} />}

      {services === null ? (
        <ListSkeleton />
      ) : services.length === 0 ? (
        <Card>
          <EmptyState
            icon={Briefcase}
            title={t('services.emptyTitle')}
            description={t('services.emptyHint')}
            action={<Button icon={Plus} onClick={openAdd}>{t('services.addFirst')}</Button>}
          />
        </Card>
      ) : (
        <Card className="divide-y divide-slate-100">
          {services.map((s) => (
            <div key={s.id} className="flex items-center gap-4 p-4 sm:p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Briefcase size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{s.title}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                  <Timer size={14} /> {formatDuration(s.durationMin)}
                </p>
              </div>
              <p className="text-sm font-semibold text-emerald-600 sm:text-base">{formatPrice(s.price)}</p>
              <div className="flex gap-1">
                <button
                  onClick={() => setModal({ open: true, service: s })}
                  aria-label={t('common.editItem', { name: s.title })}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600"
                >
                  <Pencil size={16} />
                </button>
                <button
                  onClick={() => setToDelete(s)}
                  aria-label={t('common.deleteItem', { name: s.title })}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </Card>
      )}

      <ServiceModal
        open={modal.open}
        service={modal.service}
        onClose={closeModal}
        onLimit={(message) => {
          closeModal();
          setLimitMessage(message);
        }}
        onSaved={() => {
          setLimitMessage('');
          closeModal();
          load();
        }}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t('services.deleteTitle')}
        message={toDelete ? t('services.deleteMessage', { name: toDelete.title }) : ''}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
