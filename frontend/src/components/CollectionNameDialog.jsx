import { useState } from 'react';
import Modal from './Modal.jsx';

export default function CollectionNameDialog({ title, initial = '', confirmLabel, onSubmit, onClose }) {
  const [name, setName] = useState(initial);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setErr('Give your collection a name.');
    setBusy(true); setErr('');
    try { await onSubmit(n); } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Modal title={title} onClose={onClose} size="sm" center>
      <form onSubmit={submit} noValidate>
        <input aria-label="Collection name" autoFocus maxLength={50} value={name}
          onChange={e => { setName(e.target.value); setErr(''); }}
          placeholder="Name your collection (e.g. Date night ideas)" />
        <p className="field-hint">{name.trim().length}/50</p>
        {err && <p className="field-error" role="alert">{err}</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn ghost small" onClick={onClose}>Cancel</button>
          <button className="btn small" disabled={busy}>{busy ? 'Saving…' : confirmLabel}</button>
        </div>
      </form>
    </Modal>
  );
}