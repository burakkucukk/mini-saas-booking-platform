import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Pencil, Plus, Trash2, Users } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import PlanLimitBanner from '../../components/billing/PlanLimitBanner';
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, Input, Modal, PageHeader, Skeleton, Toggle } from '../../components/ui';

const EMPTY_FORM = { name: '', title: '', isActive: true };

function StaffModal({ open, member, onClose, onSaved, onLimit }) {
  const toast = useToast();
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
      toast.success(editing ? 'Staff member updated.' : 'Staff member added.');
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
    <Modal open={open} onClose={onClose} title={editing ? 'Edit staff member' : 'Add a staff member'}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Full name" placeholder="e.g. Jordan Blake" value={form.name} onChange={set('name')} error={errors.name} autoFocus />
        <Input label="Title" placeholder="e.g. Senior Barber" value={form.title} onChange={set('title')} error={errors.title} hint="Shown to clients when they choose who to book with." />
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-slate-900">Accepting bookings</p>
            <p className="text-xs text-slate-500">Inactive members are hidden from the booking page.</p>
          </div>
          <Toggle checked={form.isActive} onChange={(isActive) => setForm((f) => ({ ...f, isActive }))} label="Accepting bookings" />
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? 'Save changes' : 'Add staff member'}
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
      toast.success(data?.deactivated ? `${toDelete.name} has past appointments, so they were deactivated instead.` : 'Staff member removed.');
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
        title="Staff"
        description="The people clients can book with. Each member has their own calendar and days off."
        action={staff?.length > 0 && <Button icon={Plus} onClick={openAdd}>Add staff member</Button>}
      />

      {limitMessage && <PlanLimitBanner message={limitMessage} onDismiss={() => setLimitMessage('')} />}

      {staff === null ? (
        <GridSkeleton />
      ) : staff.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="No staff yet"
            description="Add the people who take appointments so clients can choose who to book with."
            action={<Button icon={Plus} onClick={openAdd}>Add your first staff member</Button>}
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
                  <p className="truncate text-sm text-slate-500">{s.title || 'Team member'}</p>
                </div>
                <div className="flex gap-0.5 transition sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                  <button
                    onClick={() => setModal({ open: true, member: s })}
                    aria-label={`Edit ${s.name}`}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    onClick={() => setToDelete(s)}
                    aria-label={`Remove ${s.name}`}
                    className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge tone={s.isActive ? 'emerald' : 'slate'}>{s.isActive ? 'Active' : 'Inactive'}</Badge>
                <Badge tone={s.upcomingAppointments ? 'indigo' : 'slate'}>
                  <CalendarClock size={12} /> {s.upcomingAppointments} upcoming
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
        title="Remove staff member?"
        message={
          toDelete
            ? `${toDelete.name} will be removed. If they have past appointments they are deactivated instead, so your history stays intact. Members with upcoming appointments cannot be removed.`
            : ''
        }
        confirmLabel="Remove"
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
