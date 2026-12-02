import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { parseError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import AuthShell from '../../components/layout/AuthShell';
import { Button, Input } from '../../components/ui';

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', businessName: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    try {
      await register(form);
      toast.success('Your account is ready. Welcome aboard!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const { message, code, fields } = parseError(err);
      setErrors(code === 'EMAIL_TAKEN' ? { email: message } : fields);
      toast.error(code === 'VALIDATION_ERROR' ? 'Please check the form and try again.' : message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your business account"
      subtitle="Set up in under a minute. You get a booking page for your clients right away."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Your name" autoComplete="name" placeholder="Alex Morgan" value={form.name} onChange={set('name')} error={errors.name} />
        <Input label="Business name" placeholder="Classic Cuts Barbershop" value={form.businessName} onChange={set('businessName')} error={errors.businessName} hint="Your booking link is generated from this name." />
        <Input label="Email" type="email" autoComplete="email" placeholder="you@business.com" value={form.email} onChange={set('email')} error={errors.email} />
        <Input label="Password" type="password" autoComplete="new-password" placeholder="At least 8 characters" value={form.password} onChange={set('password')} error={errors.password} />
        <Button type="submit" loading={loading} className="w-full">
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
