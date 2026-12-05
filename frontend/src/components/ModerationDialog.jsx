import { useState } from 'react';
import Modal from './Modal.jsx';

const COPY = {
  warn: {
    title: 'Warn user',
    intro: (n) => `Send a warning to @${n}. Their account stays active, and the warning is saved in the moderation log.`,
    label: 'Send warning',
    placeholder: 'Tell them what to change (e.g. Please keep comments kind)',
  },
  suspend: {
    title: 'Suspend user',
    intro: (n) => `@${n} can still browse, but can’t post, comment, or vote until the suspension ends.`,
    label: 'Suspend user',
    placeholder: 'Why is this account being suspended?',
  },
  ban: {
    title: 'Ban user',
    intro: (n) => `Are you sure you want to ban @${n}? They won’t be able to log in. They can send an appeal.`,
    label: 'Ban user',
    placeholder: 'Why is this account being banned?',
  },
};
const PRESETS = [1, 3, 7, 14, 30];

export default function ModerationDialog({ kind, user, onSubmit, onClose }) {
  const copy = COPY[kind];
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('7');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const r = reason.trim();
    if (r.length < 3) return setErr('Please give a short reason (at least 3 characters).');
    const d = Number(days);
    if (kind === 'suspend' && (!Number.isInteger(d) || d < 1 || d > 365)) {
      return setErr('Days must be a whole number from 1 to 365.');
    }
    setBusy(true); setErr('');
    try { await onSubmit({ reason: r, days: d }); }
    catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Modal title={copy.title} onClose={onClose} center>
      <form onSubmit={submit} noValidate>
        <p className="!mt-0 text-center">{copy.intro(user.username)}</p>

        {kind === 'suspend' && (
          <div className="field">
            <label htmlFor="mod-days" className="text-center">For how many days?</label>
            <div className="chips justify-center" role="group" aria-label="Suspension length presets">
              {PRESETS.map(p => (
                <button key={p} type="button" className={'chip' + (Number(days) === p ? ' on' : '')}
                  onClick={() => { setDays(String(p)); setErr(''); }}>{p} day{p === 1 ? '' : 's'}</button>
              ))}
            </div>
            <input id="mod-days" type="number" min="1" max="365" value={days}
              onChange={e => { setDays(e.target.value); setErr(''); }} placeholder="Or type a number of days (1 to 365)" />
          </div>
        )}

        <label htmlFor="mod-reason">Reason</label>
        <textarea id="mod-reason" rows={3} maxLength={300} value={reason}
          onChange={e => { setReason(e.target.value); setErr(''); }} placeholder={copy.placeholder} />
        <p className="field-hint">{reason.trim().length}/300</p>

        {err && <p className="field-error" role="alert">{err}</p>}
        <div className="actions">
          <button type="button" className="btn ghost small" onClick={onClose}>Cancel</button>
          <button className={'btn small' + (kind === 'ban' ? ' danger-btn' : '')} disabled={busy}>
            {busy ? 'Saving…' : copy.label}
          </button>
        </div>
      </form>
    </Modal>
  );
}