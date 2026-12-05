import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';

const LABEL = { post: 'Look', comment: 'Comment', dupe: 'Dupe', account: 'Account' };

function AppealForm({ onSend, onCancel }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    const t = text.trim();
    if (t.length < 10) return setErr('Please explain in at least 10 characters.');
    setBusy(true); setErr('');
    try { await onSend(t); } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <form onSubmit={send} className="mt-2">
      <textarea aria-label="Why should this be restored?" rows={3} maxLength={500} value={text}
        onChange={e => setText(e.target.value)} placeholder="Explain why this should be restored (10 to 500 characters)" />
      <p className="field-hint">{text.trim().length}/500</p>
      {err && <p className="field-error" role="alert">{err}</p>}
      <div className="actions">
        <button className="btn small" disabled={busy}>{busy ? 'Sending…' : 'Send appeal'}</button>
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export default function Appeals() {
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);   // which item has its form open
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(() => api('/appeals/mine').then(setData).catch(e => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const send = (targetType, targetId) => async (message) => {
    const r = await api('/appeals', { method: 'POST', body: { targetType, targetId, message } });
    setMsg(r.message); setOpen(null); await load();
  };

  if (err) return <p className="error">{err}</p>;
  if (!data) return <p className="muted">Loading…</p>;

  const suspended = data.status === 'suspended';

  return (
    <>
      <h1>Appeals</h1>
      <p className="muted">If a moderator hid your content or suspended your account, you can ask them to take another look.</p>
      {msg && <p className="notice" role="status">{msg}</p>}

      <section className="panel">
        <h3>Your account</h3>
        {suspended ? (
          <>
            <p>Your account is <b>suspended</b>{data.suspendedUntil ? ` until ${new Date(data.suspendedUntil).toLocaleDateString()}` : ''}. You can still browse.</p>
            {data.accountAppealed ? <p className="chip">Appeal pending</p>
              : open === 'account' ? <AppealForm onSend={send('account', null)} onCancel={() => setOpen(null)} />
              : <button type="button" className="btn small" onClick={() => setOpen('account')}>Appeal suspension</button>}
          </>
        ) : <p className="muted">Your account is in good standing.</p>}
      </section>

      <section className="panel">
        <h3>Hidden content</h3>
        {data.items.length === 0 ? <p className="empty">None of your content is hidden.</p> : data.items.map(i => {
          const key = `${i.targetType}:${i.targetId}`;
          return (
            <div key={key} className="comment">
              <div className="row"><span className="chip">{LABEL[i.targetType]}</span><b>{i.title}</b></div>
              {i.appealed ? <p className="chip">Appeal pending</p>
                : open === key ? <AppealForm onSend={send(i.targetType, i.targetId)} onCancel={() => setOpen(null)} />
                : <button type="button" className="btn small" onClick={() => setOpen(key)}>Appeal</button>}
            </div>
          );
        })}
      </section>

      <section className="panel">
        <h3>Appeal history</h3>
        {data.appeals.length === 0 ? <p className="empty">No appeals yet.</p> : data.appeals.map(a => (
          <div key={a.id} className="row">
            <span><span className="chip">{LABEL[a.targetType]}</span> {a.message.slice(0, 80)}{a.message.length > 80 ? '…' : ''}</span>
            <span className={'chip' + (a.status === 'approved' ? ' on' : '')}>{a.status}</span>
            <span className="muted">{new Date(a.createdAt).toLocaleDateString()}</span>
          </div>
        ))}
      </section>
      <p className="muted"><Link to="/" className="link">Back to looks</Link></p>
    </>
  );
}