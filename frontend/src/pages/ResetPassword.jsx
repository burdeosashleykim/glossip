import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import AuthLayout from '../components/AuthLayout.jsx';
import { Field, PasswordInput } from '../components/EyePassword.jsx';
import { useToast } from '../components/Toast.jsx';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const toast = useToast();
  const [f, setF] = useState({ password: '', confirm: '' });
  const [touched, setTouched] = useState({});
  const [formErr, setFormErr] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const rules = {
    password: (v) => !v ? 'Enter a new password.'
      : v.length < 8 ? `Password needs at least 8 characters (you have ${v.length}).` : '',
    confirm: (v) => !v ? 'Type your new password again.'
      : v !== f.password ? 'The two passwords don’t match.' : '',
  };
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setFormErr(''); };
  const blur = (k) => () => setTouched(t => ({ ...t, [k]: true }));
  const err = (k) => (touched[k] ? rules[k](f[k]) : '');

  const submit = async (e) => {
    e.preventDefault(); setFormErr('');
    setTouched({ password: true, confirm: true });
    if (Object.keys(rules).some(k => rules[k](f[k]))) return;
    setBusy(true);
    try {
      await api('/auth/reset', { method: 'POST', body: { token, password: f.password } });
      setDone(true);
      toast('Password changed! You can log in now.');
    } catch (e) {
      setFormErr(e.message); toast(e.message, 'error'); setBusy(false);
    }
  };

  if (!token) {
    return (
      <AuthLayout title="Link not valid" subtitle="This password reset link is incomplete.">
        <Link to="/forgot-password" className="btn w-full">Request a new link</Link>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout title="Password changed" subtitle="You can now log in with your new password.">
        <Link to="/login" className="btn w-full">Go to log in</Link>
      </AuthLayout>
    );
  }

  const expired = /expired|invalid/i.test(formErr);

  return (
    <AuthLayout title="Choose a new password" subtitle="Pick something at least 8 characters long.">
      <form onSubmit={submit} noValidate>
        {formErr && (
          <div className="error" role="alert">
            <p className="!m-0">{formErr}</p>
            {expired && <p className="!mb-0 mt-1"><Link to="/forgot-password" className="link danger">Request a new link</Link></p>}
          </div>
        )}
        <Field id="new-password" label="New password" error={err('password')} hint="At least 8 characters.">
          <PasswordInput id="new-password" value={f.password} onChange={set('password')} onBlur={blur('password')}
            placeholder="Enter a new password" autoComplete="new-password" invalid={!!err('password')} />
        </Field>
        <Field id="confirm-password" label="Confirm new password" error={err('confirm')}>
          <PasswordInput id="confirm-password" value={f.confirm} onChange={set('confirm')} onBlur={blur('confirm')}
            placeholder="Type it again" autoComplete="new-password" invalid={!!err('confirm')} />
        </Field>
        <button className="btn mt-2 w-full" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
      </form>
    </AuthLayout>
  );
}