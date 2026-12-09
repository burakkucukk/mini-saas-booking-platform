import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import AuthShell from '../../components/layout/AuthShell';
import { GoogleSignIn, RoleTabs } from '../../components/auth/AuthWidgets';
import { Button, Input, PasswordInput } from '../../components/ui';

export default function RegisterPage() {
  const { register, registerCustomer } = useAuth();
  const toast = useToast();
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('role') === 'business' ? 'business' : 'customer');
  const [form, setForm] = useState({ name: '', businessName: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const isBusiness = role === 'business';
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const switchRole = (next) => {
    setRole(next);
    setErrors({});
  };

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    try {
      if (isBusiness) await register(form);
      else await registerCustomer({ name: form.name, email: form.email, password: form.password });
      toast.success(isBusiness ? t('auth.register.successBusiness') : t('auth.register.successCustomer'));
      // The route guard redirects to the right page for the signed-in role.
    } catch (err) {
      const { message, code, fields } = parseError(err);
      setErrors(code === 'EMAIL_TAKEN' ? { email: message } : fields);
      toast.error(code === 'VALIDATION_ERROR' ? t('errors.codes.VALIDATION_ERROR') : message);
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={isBusiness ? t('auth.register.businessTitle') : t('auth.register.customerTitle')}
      subtitle={
        isBusiness
          ? t('auth.register.businessSubtitle')
          : t('auth.register.customerSubtitle')
      }
      footer={
        <>
          {t('auth.register.haveAccount')}{' '}
          <Link to={`/login?role=${role}`} className="font-semibold text-indigo-600 hover:text-indigo-700">
            {t('auth.signIn')}
          </Link>
        </>
      }
    >
      <RoleTabs value={role} onChange={switchRole} />
      {!isBusiness && <GoogleSignIn text="signup_with" />}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label={t('auth.register.yourName')} autoComplete="name" placeholder={t('auth.register.namePlaceholder')} value={form.name} onChange={set('name')} error={errors.name} />
        {isBusiness && (
          <Input label={t('auth.register.businessName')} placeholder={t('auth.register.businessPlaceholder')} value={form.businessName} onChange={set('businessName')} error={errors.businessName} hint={t('auth.register.businessHint')} />
        )}
        <Input label={t('auth.email')} type="email" autoComplete="email" placeholder={isBusiness ? t('auth.emailPlaceholderBusiness') : t('auth.emailPlaceholder')} value={form.email} onChange={set('email')} error={errors.email} />
        <PasswordInput label={t('auth.password')} autoComplete="new-password" placeholder={t('auth.register.passwordPlaceholder')} value={form.password} onChange={set('password')} error={errors.password} />
        <Button type="submit" loading={loading} className="w-full">
          {t('auth.register.createAccount')}
        </Button>
      </form>
    </AuthShell>
  );
}
