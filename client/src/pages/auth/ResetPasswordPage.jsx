import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, TriangleAlert } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import AuthShell from '../../components/layout/AuthShell';
import { Button, PasswordInput } from '../../components/ui';

export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [tokenError, setTokenError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.newPassword.length < 8) next.newPassword = t('password.tooShort');
    if (form.confirmPassword !== form.newPassword) next.confirmPassword = t('password.mismatch');
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword: form.newPassword });
      toast.success(t('auth.reset.success'));
      navigate('/login', { replace: true });
    } catch (err) {
      const { message, code, fields } = parseError(err);
      if (code === 'INVALID_OR_EXPIRED_RESET_TOKEN') setTokenError(message);
      else setErrors(fields);
      toast.error(message);
      setLoading(false);
    }
  };

  const invalid = !token || tokenError;

  return (
    <AuthShell
      title={t('auth.reset.title')}
      subtitle={t('auth.reset.subtitle')}
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-700">
          <ArrowLeft size={14} /> {t('auth.forgot.backToLogin')}
        </Link>
      }
    >
      {invalid ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
            <TriangleAlert size={20} className="mt-0.5 shrink-0" />
            <p>{tokenError || t('auth.reset.missingToken')}</p>
          </div>
          <Link to="/forgot-password" className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2">
            {t('auth.reset.requestNew')}
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <PasswordInput label={t('password.new')} hint={t('password.newHint')} autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} />
          <PasswordInput label={t('password.confirm')} autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} error={errors.confirmPassword} />
          <Button type="submit" loading={loading} className="w-full">
            {t('auth.reset.submit')}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
