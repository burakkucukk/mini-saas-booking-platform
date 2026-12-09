import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, Pencil, Plus, Trash2, Users } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import PlanLimitBanner from '../../components/billing/PlanLimitBanner';
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Skeleton, Toggle } from '../../components/ui';

const EMPTY_FORM = { name: '', title: '', isActive: true };

function StaffModal({ open, member, onClose, onSaved, onLimit }) {
  const toast = useToast();
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const editing = Boolean(member);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(member ? { name: member.name, title: member.title || '', isActive: member.isActive } : EMPTY_FORM);
  }, [open, member]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      if (editing) await api.put(`/business/staff/${member.id}`, form);
      else await api.post('/business/staff', form);
      toast.success(editing ? t('staff.updated') : t('staff.added'));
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
    <Modal open={open} onClose={onClose} title={editing ? t('staff.editTitle') : t('staff.addTitle')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label={t('booking.fullName')} placeholder={t('staff.namePlaceholder')} value={form.name} onChange={set('name')} error={errors.name} autoFocus />
        <Input label={t('staff.titleLabel')} placeholder={t('staff.titlePlaceholder')} value={form.title} onChange={set('title')} error={errors.title} hint={t('staff.titleHint')} />
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-slate-900">{t('staff.accepting')}</p>
            <p className="text-xs text-slate-500">{t('staff.acceptingHint')}</p>
          </div>
          <Toggle checked={form.isActive} onChange={(isActive) => setForm((f) => ({ ...f, isActive }))} label={t('staff.accepting')} />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? t('common.saveChanges') : t('staff.add')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function GridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="space-y-4 p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="h-14 w-14 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <Skeleton className="h-6 w-24" />
        </Card>
      ))}
    </div>
  );
}

export default function StaffPage() {
  const toast = useToast();
  const { t } = useTranslation();
  const [staff, setStaff] = useState(null);
  const [modal, setModal] = useState({ open: false, member: null });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [limitMessage, setLimitMessage] = useState('');

  const load = useCallback(async () => {
    try {
      setStaff((await api.get('/business/staff')).data.staff);
    } catch (err) {
      setStaff([]);
      toast.error(parseError(err).message);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const { data } = await api.delete(`/business/staff/${toDelete.id}`);
      toast.success(data?.deactivated ? t('staff.deactivated', { name: toDelete.name }) : t('staff.removed'));
      load();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setToDelete(null);
      setDeleting(false);
    }
  };

  const openAdd = () => setModal({ open: true, member: null });
  const closeModal = () => setModal((m) => ({ ...m, open: false }));

  return (
    <>
      <PageHeader
        title={t('staff.title')}
        description={t('staff.description')}
        action={staff?.length > 0 && <Button icon={Plus} onClick={openAdd}>{t('staff.add')}</Button>}
      />

      {limitMessage && <PlanLimitBanner message={limitMessage} onDismiss={() => setLimitMessage('')} />}

      {staff === null ? (
        <GridSkeleton />
      ) : staff.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title={t('staff.emptyTitle')}
            description={t('staff.emptyHint')}
            action={<Button icon={Plus} onClick={openAdd}>{t('staff.addFirst')}</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {staff.map((s) => (
            <Card key={s.id} className={`group border-slate-200/80 p-5 transition hover:-translate-y-0.5 hover:shadow-md ${s.isActive ? '' : 'bg-slate-50/70'}`}>
              <div className="flex items-start gap-3.5">
                <Avatar name={s.name} seed={s.id} size="lg" className={s.isActive ? '' : 'opacity-50 grayscale'} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-semibold ${s.isActive ? 'text-slate-900' : 'text-slate-500'}`}>{s.name}</p>
                  <p className="truncate text-sm text-slate-500">{s.title || t('staff.teamMember')}</p>
                </div>
                <div className="flex gap-0.5 transition sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                  <button
                    onClick={() => setModal({ open: true, member: s })}
                    aria-label={t('common.editItem', { name: s.name })}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    onClick={() => setToDelete(s)}
                    aria-label={t('staff.removeItem', { name: s.name })}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge tone={s.isActive ? 'emerald' : 'slate'}>{s.isActive ? t('common.active') : t('common.inactive')}</Badge>
                <Badge tone={s.upcomingAppointments ? 'indigo' : 'slate'}>
                  <CalendarClock size={12} /> {t('staff.upcomingCount', { count: s.upcomingAppointments })}
                </Badge>
              </div>
            </Card>
          ))}
        </div>
      )}

      <StaffModal
        open={modal.open}
        member={modal.member}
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
        title={t('staff.removeTitle')}
        message={toDelete ? t('staff.removeMessage', { name: toDelete.name }) : ''}
        confirmLabel={t('common.remove')}
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
