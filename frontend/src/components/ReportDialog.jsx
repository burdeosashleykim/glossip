import { useState } from 'react';
import Modal from './Modal.jsx';
import { api } from '../services/api.js';
import { useToast } from './Toast.jsx';

const REASONS = [
  'Spam or scam',
  'Hate or harassment',
  'Body or skin shaming',
  'Nudity or sexual content',
  'Violence or harmful content',
  'False or unsafe product claims',
  'Using someone else’s photos',
  'Something else',
];

export default function ReportDialog({ targetType, targetId, label, onClose }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!reason) return setErr('Please select a reason.');
    setBusy(true); setErr('');
    try {
      const text = (reason + (details.trim() ? ': ' + details.trim() : '')).slice(0, 300);
      const r = await api('/reports', { method: 'POST', body: { targetType, targetId, reason: text } });
      toast(r.message);
      onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Modal title={`Report this ${label}`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="muted">Please select a reason. Moderators review every report.</p>
        <fieldset className="reasons">
          <legend className="sr-only">Reason for reporting</legend>
          {REASONS.map(r => (
            <label key={r} className={'reason' + (reason === r ? ' on' : '')}>
              <input type="radio" name="reason" value={r} checked={reason === r}
                onChange={() => { setReason(r); setErr(''); }} />
              {r}
            </label>
          ))}
        </fieldset>
        <label>Details (optional)
          <textarea rows={2} maxLength={200} value={details} onChange={e => setDetails(e.target.value)}
            placeholder="Add anything that helps the moderators (up to 200 characters)" />
        </label>
        {err && <p className="field-error" role="alert">{err}</p>}
        <div className="actions">
          <button className="btn small" disabled={busy}>{busy ? 'Sending…' : 'Submit report'}</button>
          <button type="button" className="link" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}