import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, FlaskConical, MailCheck } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import AuthShell from '../../components/layout/AuthShell';
import { Button, Input } from '../../components/ui';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(null); // { demoResetUrl? }

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setSent({ demoResetUrl: data.demoResetUrl });
    } catch (err) {
      const { message, fields } = parseError(err);
      setError(fields.email || message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.forgot.title')}
      subtitle={t('auth.forgot.subtitle')}
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-700">
          <ArrowLeft size={14} /> {t('auth.forgot.backToLogin')}
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
            <MailCheck size={20} className="mt-0.5 shrink-0" />
            <p>{t('auth.forgot.sent', { email })}</p>
          </div>
          {sent.demoResetUrl && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <FlaskConical size={16} /> {t('auth.forgot.sandboxTitle')}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">{t('auth.forgot.sandboxHint')}</p>
              <Link to={sent.demoResetUrl} className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2">
                {t('auth.forgot.sandboxButton')}
              </Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5" noValidate>
          <Input label={t('auth.email')} type="email" autoComplete="email" placeholder={t('auth.emailPlaceholder')} value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
          <Button type="submit" loading={loading} className="w-full">
            {t('auth.forgot.submit')}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
