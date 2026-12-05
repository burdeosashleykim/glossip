import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import AuthLayout from '../components/AuthLayout.jsx';
import { Field, PasswordInput } from '../components/EyePassword.jsx';
import { useToast } from '../components/Toast.jsx';

// Same rules as the backend, so users see problems before sending
const rules = {
  username: (v) => !v.trim() ? 'Username is required.'
    : !/^[a-zA-Z0-9_]{3,20}$/.test(v) ? 'Use 3 to 20 letters, numbers, or underscores only. No spaces or symbols.' : '',
  email: (v) => !v.trim() ? 'Email is required.'
    : !/^\S+@\S+\.\S+$/.test(v) ? 'Enter a valid email, like name@example.com.' : '',
  password: (v) => !v ? 'Password is required.'
    : v.length < 8 ? `Password needs at least 8 characters (you have ${v.length}).` : '',
  confirmedAge: (v) => v ? '' : 'Please confirm that you are 13 or older.',
  agreedToTerms: (v) => v ? '' : 'Please accept the community rules and privacy notice.',
};

export default function Register() {
  const toast = useToast();
  const [f, setF] = useState({ username: '', email: '', password: '', agreedToTerms: false, confirmedAge: false });
  const [touched, setTouched] = useState({});
  const [server, setServer] = useState({});   // errors that came back from the backend
  const [formErr, setFormErr] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => {
    setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
    setServer(s => ({ ...s, [k]: '' }));
    setFormErr('');
  };
  const blur = (k) => () => setTouched(t => ({ ...t, [k]: true }));
  const err = (k) => (touched[k] ? rules[k](f[k]) : '') || server[k] || '';

  const submit = async (e) => {
    e.preventDefault(); setFormErr('');
    setTouched({ username: true, email: true, password: true, confirmedAge: true, agreedToTerms: true });
    if (Object.keys(rules).some(k => rules[k](f[k]))) return;

    setBusy(true);
    try {
      const r = await api('/auth/register', { method: 'POST', body: f });
      setDone(r.message);
      toast('Account created successfully!');
    } catch (e) {
      const m = e.message;
      if (/username/i.test(m)) setServer({ username: m });
      else if (/email/i.test(m)) setServer({ email: m });
      else if (/password/i.test(m)) setServer({ password: m });
      else { setFormErr(m); toast(m, 'error'); }
      setBusy(false);
    }
  };

  if (done) {
    return (
      <AuthLayout title="Almost there" subtitle="One more step before you can log in.">
        <div className="soft-blue" role="status"><p className="!m-0">{done}</p></div>
        <Link to="/login" className="btn mt-5 w-full">Go to log in</Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Create your account" subtitle="Join the community and share your first look.">
      <form onSubmit={submit} noValidate>
        {formErr && <p className="error" role="alert">{formErr}</p>}

        <Field id="username" label="Username" error={err('username')} hint="3 to 20 letters, numbers, or underscores. No spaces.">
          <input id="username" value={f.username} onChange={set('username')} onBlur={blur('username')}
            placeholder="Enter your username (e.g. glam_girl21)" autoComplete="username"
            aria-invalid={err('username') ? true : undefined} aria-describedby="username-msg" />
        </Field>

        <Field id="email" label="Email" error={err('email')} hint="We’ll send a verification link to this address.">
          <input id="email" type="email" value={f.email} onChange={set('email')} onBlur={blur('email')}
            placeholder="Enter your email (e.g. name@example.com)" autoComplete="email"
            aria-invalid={err('email') ? true : undefined} aria-describedby="email-msg" />
        </Field>

        <Field id="password" label="Password" error={err('password')} hint="At least 8 characters.">
          <PasswordInput id="password" value={f.password} onChange={set('password')} onBlur={blur('password')}
            placeholder="Enter a password (8+ characters)" autoComplete="new-password" invalid={!!err('password')} />
        </Field>

        <div className="field">
          <label className="check"><input type="checkbox" checked={f.confirmedAge} onChange={set('confirmedAge')} onBlur={blur('confirmedAge')} />
            I am 13 years old or older.</label>
          {err('confirmedAge') && <p className="field-error" role="alert">{err('confirmedAge')}</p>}
        </div>
        <div className="field">
          <label className="check"><input type="checkbox" checked={f.agreedToTerms} onChange={set('agreedToTerms')} onBlur={blur('agreedToTerms')} />
            I accept the community rules and agree that my account details and photos are stored under the Data Privacy Act of 2012 (RA 10173). I can delete my account and data at any time.</label>
          {err('agreedToTerms') && <p className="field-error" role="alert">{err('agreedToTerms')}</p>}
        </div>

        <button className="btn mt-2 w-full" disabled={busy}>{busy ? 'Creating…' : 'Sign up'}</button>
      </form>

      <div className="my-5 flex items-center gap-3 text-sm text-ink-soft">
        <span className="h-px flex-1 bg-blush" />or<span className="h-px flex-1 bg-blush" />
      </div>
      <Link to="/login" className="btn ghost w-full">I already have an account</Link>
    </AuthLayout>
  );
}