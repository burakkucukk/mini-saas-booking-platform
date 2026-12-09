import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button, Input, Modal, Select, Skeleton } from '../../components/ui';
import { formatClock, todayStr } from '../../utils/dates';
import { formatDuration, formatPrice } from '../../utils/format';
import { phoneError, normalizeMobile } from '../../utils/phone';

/** Walk-in / phone booking. Slots come from the same availability endpoint the public booking page uses. */
export default function NewAppointmentModal({ open, onClose, staff, initialDate, onCreated }) {
  const { business } = useAuth();
  const toast = useToast();
  const { t } = useTranslation();
  const [services, setServices] = useState(null);
  const [form, setForm] = useState({ serviceId: '', staffId: 'any', date: initialDate, time: '', clientName: '', clientPhone: '' });
  const [slots, setSlots] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Reset whenever the dialog opens.
  useEffect(() => {
    if (!open) return;
    setForm({ serviceId: '', staffId: 'any', date: initialDate < todayStr() ? todayStr() : initialDate, time: '', clientName: '', clientPhone: '' });
    setErrors({});
    setSlots(null);
    api
      .get('/business/services')
      .then((res) => {
        setServices(res.data.services);
        setForm((f) => ({ ...f, serviceId: res.data.services[0] ? String(res.data.services[0].id) : '' }));
      })
      .catch((err) => toast.error(parseError(err).message));
  }, [open, initialDate, toast]);

  const { serviceId, staffId, date } = form;
  useEffect(() => {
    if (!open || !serviceId || !date) return undefined;
    let cancelled = false;
    setSlots(null);
    api
      .get(`/public/${business.slug}/slots`, { params: { date, serviceId, staffId } })
      .then((res) => !cancelled && setSlots(res.data.slots))
      .catch(() => !cancelled && setSlots([]));
    return () => {
      cancelled = true;
    };
  }, [open, business.slug, serviceId, staffId, date]);

  const set = (key) => (e) => {
    const value = e.target.value;
    // Changing service/staff/date invalidates the chosen time.
    setForm((f) => ({ ...f, [key]: value, ...(['serviceId', 'staffId', 'date'].includes(key) ? { time: '' } : {}) }));
    setErrors((errs) => ({ ...errs, [key]: undefined }));
  };

  const service = services?.find((s) => String(s.id) === serviceId);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!serviceId) next.serviceId = t('newAppointment.chooseService');
    if (!form.time) next.time = t('newAppointment.pickTime');
    if (form.clientName.trim().length < 2) next.clientName = t('newAppointment.enterName');
    if (!normalizeMobile(form.clientPhone)) next.clientPhone = phoneError();
    if (Object.keys(next).length) return setErrors(next);

    setSaving(true);
    try {
      const res = await api.post('/business/appointments', {
        serviceId: Number(serviceId),
        staffId: staffId === 'any' ? null : Number(staffId),
        date,
        time: form.time,
        clientName: form.clientName.trim(),
        clientPhone: form.clientPhone,
      });
      toast.success(t('newAppointment.booked', { name: res.data.appointment.clientName }));
      onCreated(res.data.appointment);
      onClose();
    } catch (err) {
      const parsed = parseError(err);
      toast.error(parsed.message);
      if (parsed.status === 400) setErrors(parsed.fields);
      if (parsed.status === 409 || parsed.status === 422) {
        setForm((f) => ({ ...f, time: '' }));
        setSlots(null);
        api
          .get(`/public/${business.slug}/slots`, { params: { date, serviceId, staffId } })
          .then((r) => setSlots(r.data.slots))
          .catch(() => setSlots([]));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('newAppointment.title')}>
      {services && services.length === 0 ? (
        <p className="text-sm text-slate-600">{t('newAppointment.noServices')}</p>
      ) : (
        <form onSubmit={submit} noValidate className="max-h-[70vh] space-y-4 overflow-y-auto px-0.5 pb-1">
          <Select label={t('booking.service')} value={serviceId} onChange={set('serviceId')} error={errors.serviceId} disabled={!services}>
            {(services || []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} · {formatDuration(s.durationMin)} · {formatPrice(s.price)}
              </option>
            ))}
          </Select>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select label={t('drawer.staff')} value={staffId} onChange={set('staffId')} error={errors.staffId}>
              <option value="any">{t('booking.anyFastest')}</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Input label={t('booking.date')} type="date" min={todayStr()} value={date} onChange={set('date')} error={errors.date} />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-sm font-medium text-slate-700">{t('booking.availableTimes')}</p>
              {service && <span className="text-xs text-slate-500">{formatDuration(service.durationMin)}</span>}
            </div>
            {slots === null ? (
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 8 }, (_, i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-sm text-slate-500">{t('newAppointment.noTimes')}</p>
            ) : (
              <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={t('booking.availableTimes')}>
                {slots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    role="radio"
                    aria-checked={form.time === slot}
                    onClick={() => {
                      setForm((f) => ({ ...f, time: slot }));
                      setErrors((errs) => ({ ...errs, time: undefined }));
                    }}
                    className={`rounded-lg border px-2 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      form.time === slot ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50'
                    }`}
                  >
                    {formatClock(slot)}
                  </button>
                ))}
              </div>
            )}
            {errors.time && <p className="mt-1 text-xs font-medium text-rose-600">{errors.time}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('newAppointment.clientName')} placeholder={t('newAppointment.namePlaceholder')} value={form.clientName} onChange={set('clientName')} error={errors.clientName} maxLength={100} />
            <Input label={t('booking.phone')} type="tel" inputMode="tel" placeholder="0532 123 45 67" value={form.clientPhone} onChange={set('clientPhone')} error={errors.clientPhone} />
          </div>

          <div className="flex justify-end gap-3 pt-1">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" icon={Zap} loading={saving}>
              {t('newAppointment.submit')}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
