import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { Field, PasswordInput } from '../components/EyePassword.jsx';

export default function BanAppeal() {
  const [f, setF] = useState({ username: '', password: '', message: '' });
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErr(''); };

  const submit = async (e) => {
    e.preventDefault();
    if (!f.username.trim() || !f.password) return setErr('Enter your username and password so we know it is you.');
    if (f.message.trim().length < 10) return setErr('Please explain in at least 10 characters.');
    setBusy(true);
    try { setDone((await api('/appeals/ban', { method: 'POST', body: f })).message); }
    catch (e) { setErr(e.message); setBusy(false); }
  };

  if (done) {
    return (
      <section className="window mx-auto mt-6 max-w-md">
        <div className="window-title">APPEAL.EXE</div>
        <div className="window-body">
          <h2>Appeal sent</h2>
          <p>{done}</p>
          <Link to="/login" className="btn small mt-3">Back to log in</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="window mx-auto mt-6 max-w-md">
      <div className="window-title">APPEAL.EXE</div>
      <form className="window-body" onSubmit={submit} noValidate>
        <h2>Appeal a ban</h2>
        <p className="muted">Enter your login details so we know it is you, then tell the moderators why the ban should be lifted.</p>
        {err && <p className="error" role="alert">{err}</p>}

        <Field id="appeal-username" label="Username or email">
          <input id="appeal-username" value={f.username} onChange={set('username')} placeholder="Enter your username or email" autoComplete="username" />
        </Field>
        <Field id="appeal-password" label="Password">
          <PasswordInput id="appeal-password" value={f.password} onChange={set('password')} placeholder="Enter your password" autoComplete="current-password" />
        </Field>
        <Field id="appeal-message" label="Your appeal" hint={`${f.message.trim().length}/500 (at least 10 characters)`}>
          <textarea id="appeal-message" rows={4} maxLength={500} value={f.message} onChange={set('message')}
            placeholder="Explain why the ban should be lifted" />
        </Field>

        <button className="btn small" disabled={busy}>{busy ? 'Sending…' : 'Send appeal'}</button>
        <p className="muted mt-3"><Link to="/login" className="link">Back to log in</Link></p>
      </form>
    </section>
  );
}