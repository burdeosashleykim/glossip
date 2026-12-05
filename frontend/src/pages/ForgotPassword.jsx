import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import AuthLayout from '../components/AuthLayout.jsx';
import { Field } from '../components/EyePassword.jsx';
import { useToast } from '../components/Toast.jsx';

export default function ForgotPassword() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  const problem = !email.trim() ? 'Enter your email address.'
    : !/^\S+@\S+\.\S+$/.test(email.trim()) ? 'Enter a valid email, like name@example.com.' : '';

  const submit = async (e) => {
    e.preventDefault(); setFormErr(''); setTouched(true);
    if (problem) return;
    setBusy(true);
    try {
      const r = await api('/auth/forgot', { method: 'POST', body: { email: email.trim() } });
      setDone(r.message);
      toast('Reset link sent. Check your email.');
    } catch (e) {
      setFormErr(e.message); toast(e.message, 'error'); setBusy(false);
    }
  };

  if (done) {
    return (
      <AuthLayout title="Check your email" subtitle="We’ve sent you a link to reset your password.">
        <div className="soft-blue" role="status"><p className="!m-0">{done}</p></div>
        <p className="muted mt-3 text-sm">The link works for 1 hour. If you don’t see it, check your spam folder.</p>
        <Link to="/login" className="btn mt-4 w-full">Back to log in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your email and we’ll send you a link to choose a new one.">
      <form onSubmit={submit} noValidate>
        {formErr && <p className="error" role="alert">{formErr}</p>}
        <Field id="forgot-email" label="Email address" error={touched ? problem : ''}>
          <input id="forgot-email" type="email" value={email}
            onChange={e => { setEmail(e.target.value); setFormErr(''); }} onBlur={() => setTouched(true)}
            placeholder="Enter your email" autoComplete="email"
            aria-invalid={touched && problem ? true : undefined} aria-describedby="forgot-email-msg" />
        </Field>
        <button className="btn mt-2 w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
      </form>
      <p className="muted mt-5 text-center"><Link to="/login" className="link">Back to log in</Link></p>
    </AuthLayout>
  );
}