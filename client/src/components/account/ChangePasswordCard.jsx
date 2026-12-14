import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Button, Card, PasswordInput } from '../ui';

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

/** Change-password form shared by the owner Settings page and the customer Security tab. */
export default function ChangePasswordCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.newPassword.length < 8) next.newPassword = t('password.tooShort');
    else if (form.newPassword === form.currentPassword) next.newPassword = t('password.sameAsOld');
    if (form.confirmPassword !== form.newPassword) next.confirmPassword = t('password.mismatch');
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      toast.success(t('password.changed'));
      setForm(EMPTY);
    } catch (err) {
      const { message, code, fields } = parseError(err);
      setErrors(code === 'INVALID_CURRENT_PASSWORD' ? { currentPassword: message } : fields);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <KeyRound size={18} />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">{t('password.title')}</h2>
          <p className="mt-0.5 text-sm text-slate-500">{t('password.description')}</p>
        </div>
      </div>
      <form onSubmit={submit} noValidate autoComplete="off" className="mt-6 max-w-md space-y-4">
        <PasswordInput label={t('password.current')} hint={t('password.currentHint')} name="verify-old-secret" autoComplete="new-password" value={form.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} />
        <PasswordInput label={t('password.new')} hint={t('password.newHint')} name="fresh-secret" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} />
        <PasswordInput label={t('password.confirm')} name="fresh-secret-confirm" autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} />
        <Button type="submit" loading={saving}>
          {t('password.submit')}
        </Button>
      </form>
    </Card>
  );
}
