import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, CheckCircle2, Clock, Phone, RotateCcw, Scissors, StickyNote, UserX, User } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Avatar, Button, Drawer } from '../../components/ui';
import StatusBadge from '../../components/appointments/StatusBadge';
import { formatDateLong, formatClock } from '../../utils/dates';
import { formatDuration, formatPrice } from '../../utils/format';
import { formatMobile } from '../../utils/phone';

function Row({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
        <Icon size={16} />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
        <div className="mt-0.5 text-sm text-slate-900">{children}</div>
      </div>
    </div>
  );
}

/** Appointment detail: one-click status changes and an internal notes field. `onChanged` receives the updated appointment. */
export default function AppointmentDrawer({ appointment, onClose, onChanged }) {
  const toast = useToast();
  const { t } = useTranslation();
  const [busy, setBusy] = useState(null);
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    setNotes(appointment?.businessNotes || '');
  }, [appointment?.id, appointment?.businessNotes]);

  if (!appointment) return <Drawer open={false} />;
  const a = appointment;

  const setStatus = async (status, message) => {
    setBusy(status);
    try {
      const res = await api.patch(`/business/appointments/${a.id}/status`, { status });
      onChanged(res.data.appointment);
      toast.success(message);
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setBusy(null);
    }
  };

  const saveNotes = async () => {
    setSavingNotes(true);
    try {
      const res = await api.patch(`/business/appointments/${a.id}/notes`, { businessNotes: notes });
      onChanged(res.data.appointment);
      toast.success(t('drawer.notesSaved'));
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setSavingNotes(false);
    }
  };

  const notesDirty = notes.trim() !== (a.businessNotes || '');

  return (
    <Drawer open onClose={onClose} title={t('drawer.title')}>
      <div className="flex items-center gap-3">
        <Avatar name={a.clientName} seed={a.clientPhone} size="lg" />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-slate-900">{a.clientName}</p>
          <div className="mt-1">
            <StatusBadge status={a.status} />
          </div>
        </div>
      </div>

      <div className="mt-5 divide-y divide-slate-100 rounded-2xl border border-slate-200/80 px-4">
        <Row icon={Phone} label={t('booking.phone')}>
          <a href={`tel:${a.clientPhone}`} className="font-medium text-indigo-600 hover:underline">
            {formatMobile(a.clientPhone)}
          </a>
        </Row>
        <Row icon={Scissors} label={t('booking.service')}>
          <span className="font-medium">{a.service.title}</span>
          <span className="text-slate-500"> · {formatDuration(a.service.durationMin)}</span>
          <p className="mt-0.5 font-semibold text-emerald-600">{formatPrice(a.priceSnapshot)}</p>
        </Row>
        <Row icon={User} label={t('drawer.staff')}>
          <span className="font-medium">{a.staff.name}</span>
          {a.staff.title && <span className="text-slate-500"> · {a.staff.title}</span>}
        </Row>
        <Row icon={Clock} label={t('account.when')}>
          <span className="font-medium">{formatDateLong(a.date)}</span>
          <p className="text-slate-500">
            {formatClock(a.startTime)} – {formatClock(a.endTime)}
          </p>
        </Row>
        {a.notes && (
          <Row icon={StickyNote} label={t('drawer.clientNote')}>
            <p className="whitespace-pre-wrap text-slate-700">{a.notes}</p>
          </Row>
        )}
      </div>

      <h3 className="mb-2 mt-6 text-sm font-semibold text-slate-900">{t('drawer.updateStatus')}</h3>
      <div className="grid grid-cols-2 gap-2">
        {a.status !== 'completed' && (
          <Button variant="secondary" icon={CheckCircle2} loading={busy === 'completed'} disabled={busy !== null} onClick={() => setStatus('completed', t('drawer.markedCompleted'))} className="text-emerald-700">
            {t('drawer.complete')}
          </Button>
        )}
        {a.status !== 'no_show' && (
          <Button variant="secondary" icon={UserX} loading={busy === 'no_show'} disabled={busy !== null} onClick={() => setStatus('no_show', t('drawer.markedNoShow'))} className="text-amber-700">
            {t('status.no_show')}
          </Button>
        )}
        {a.status !== 'cancelled' && (
          <Button variant="secondary" icon={Ban} loading={busy === 'cancelled'} disabled={busy !== null} onClick={() => setStatus('cancelled', t('drawer.markedCancelled'))} className="text-rose-700">
            {t('common.cancel')}
          </Button>
        )}
        {a.status !== 'confirmed' && (
          <Button variant="secondary" icon={RotateCcw} loading={busy === 'confirmed'} disabled={busy !== null} onClick={() => setStatus('confirmed', t('drawer.restored'))}>
            {t('drawer.restore')}
          </Button>
        )}
      </div>

      <h3 className="mb-2 mt-6 text-sm font-semibold text-slate-900">{t('drawer.internalNotes')}</h3>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        maxLength={1000}
        rows={4}
        placeholder={t('drawer.notesPlaceholder')}
        aria-label={t('drawer.internalNotes')}
        className="block w-full resize-none rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
      />
      <div className="mt-2 flex items-center justify-between">
        <span className="text-xs text-slate-400">{notes.length}/1000</span>
        <Button onClick={saveNotes} loading={savingNotes} disabled={!notesDirty}>
          {t('drawer.saveNotes')}
        </Button>
      </div>
    </Drawer>
  );
}
