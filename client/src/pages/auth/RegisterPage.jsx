import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import AuthShell from '../../components/layout/AuthShell';
import { GoogleSignIn, RoleTabs } from '../../components/auth/AuthWidgets';
import { Button, Input, PasswordInput } from '../../components/ui';

export default function RegisterPage() {
  const { register, registerCustomer } = useAuth();
  const toast = useToast();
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
      toast.success(isBusiness ? 'Your account is ready. Welcome aboard!' : 'Your account is ready. Happy booking!');
      // The route guard redirects to the right page for the signed-in role.
    } catch (err) {
      const { message, code, fields } = parseError(err);
      setErrors(code === 'EMAIL_TAKEN' ? { email: message } : fields);
      toast.error(code === 'VALIDATION_ERROR' ? 'Please check the form and try again.' : message);
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={isBusiness ? 'Create your business account' : 'Create your customer account'}
      subtitle={
        isBusiness
          ? 'Set up in under a minute. You get a booking page for your clients right away.'
          : 'Book in seconds, manage your appointments and save your favorite places.'
      }
      footer={
        <>
          Already have an account?{' '}
          <Link to={`/login?role=${role}`} className="font-semibold text-indigo-600 hover:text-indigo-700">
            Sign in
          </Link>
        </>
      }
    >
      <RoleTabs value={role} onChange={switchRole} />
      {!isBusiness && <GoogleSignIn text="signup_with" />}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Your name" autoComplete="name" placeholder="Alex Morgan" value={form.name} onChange={set('name')} error={errors.name} />
        {isBusiness && (
          <Input label="Business name" placeholder="Classic Cuts Barbershop" value={form.businessName} onChange={set('businessName')} error={errors.businessName} hint="Your booking link is generated from this name." />
        )}
        <Input label="Email" type="email" autoComplete="email" placeholder={isBusiness ? 'you@business.com' : 'you@example.com'} value={form.email} onChange={set('email')} error={errors.email} />
        <PasswordInput label="Password" autoComplete="new-password" placeholder="At least 8 characters" value={form.password} onChange={set('password')} error={errors.password} />
        <Button type="submit" loading={loading} className="w-full">
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
