import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { Field, PasswordInput } from '../components/EyePassword.jsx';
import { useToast } from '../components/Toast.jsx';

const rules = {
  username: (v) => v.trim() ? '' : 'Enter your username or email.',
  password: (v) => v ? '' : 'Enter your password.',
};

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ username: '', password: '' });
  const [touched, setTouched] = useState({});
  const [formErr, setFormErr] = useState('');
  const [banned, setBanned] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setFormErr(''); setBanned(false); };
  const blur = (k) => () => setTouched(t => ({ ...t, [k]: true }));
  const err = (k) => (touched[k] ? rules[k](f[k]) : '');

  const submit = async (e) => {
    e.preventDefault(); setFormErr(''); setBanned(false);
    setTouched({ username: true, password: true });
    if (Object.keys(rules).some(k => rules[k](f[k]))) return;

    setBusy(true);
    try {
      const u = await login(f.username.trim(), f.password);
      toast(`Welcome back, @${u.username}!`);
      nav('/');
      nav(['admin', 'moderator'].includes(u.role) ? '/admin' : '/');
    } catch (e) {
      setFormErr(e.message);
      setBanned(/banned/i.test(e.message));
      toast(e.message, 'error');
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to see new looks, tag products, and find dupes.">
      <form onSubmit={submit} noValidate>
        {formErr && (
          <div className="error" role="alert">
            <p className="!m-0">{formErr}</p>
            {banned && (
              <p className="!mb-0 mt-1">
                <Link to="/appeal-ban" className="link danger">Appeal this ban</Link>
              </p>
            )}
          </div>
        )}

        <Field id="login-username" label="Username or email" error={err('username')}>
          <input id="login-username" value={f.username} onChange={set('username')} onBlur={blur('username')}
            placeholder="Enter your username or email" autoComplete="username"
            aria-invalid={err('username') ? true : undefined} aria-describedby="login-username-msg" />
        </Field>

        <Field id="login-password" label="Password" error={err('password')}>
          <PasswordInput id="login-password" value={f.password} onChange={set('password')} onBlur={blur('password')}
            placeholder="Enter your password" autoComplete="current-password" invalid={!!err('password')} />
        </Field>

        <p className="mb-1 mt-0 text-right text-sm">
          <Link to="/forgot-password" className="link">Forgot password?</Link>
        </p>

        <button className="btn mt-2 w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>

      <div className="my-5 flex items-center gap-3 text-sm text-ink-soft">
        <span className="h-px flex-1 bg-blush" />or<span className="h-px flex-1 bg-blush" />
      </div>
      <Link to="/register" className="btn ghost w-full">Create new account</Link>
    </AuthLayout>
  );
}