import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import Modal from './Modal.jsx';
import { Bookmark } from './Icons.jsx';
import { useToast } from './Toast.jsx';

export default function SaveToCollection({ postId }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => api(`/collections?postId=${postId}`).then(setList).catch(e => { setErr(e.message); setList([]); }),
    [postId]
  );
  useEffect(() => { load(); }, [load]);

  const saved = !!list?.some(c => c.hasPost);

  const toggle = async (c) => {
    setBusy(true); setErr('');
    try {
      if (c.hasPost) {
        await api(`/collections/${c.id}/posts/${postId}`, { method: 'DELETE' });
        toast(`Removed from “${c.name}”.`);
      } else {
        await api(`/collections/${c.id}/posts`, { method: 'POST', body: { postId } });
        toast(`Saved to “${c.name}”.`);
      }
      await load();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const create = async (e) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setErr('Give your collection a name.');
    setBusy(true); setErr('');
    try {
      const c = await api('/collections', { method: 'POST', body: { name: n } });
      await api(`/collections/${c.id}/posts`, { method: 'POST', body: { postId } });
      toast(`Saved to “${c.name}”.`);
      setName('');
      await load();
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  return (
    <>
      <button type="button" className={'act' + (saved ? ' on' : '')} onClick={() => setOpen(true)}
        aria-haspopup="dialog" aria-label={saved ? 'Saved. Manage collections for this look' : 'Save to a collection'}>
        <span className="act-ico"><Bookmark filled={saved} /></span><b>{saved ? 'Saved' : 'Save'}</b>
      </button>

      {open && (
        <Modal title="Save to collection" onClose={() => setOpen(false)} center>
          {list === null ? <p className="muted text-center">Loading…</p> : list.length === 0 ? (
            <p className="empty">No collections yet. Create your first one below.</p>
          ) : (
            <ul className="plain collection-list">
              {list.map(c => (
                <li key={c.id}>
                  <button type="button" className={'collection-row' + (c.hasPost ? ' on' : '')}
                    onClick={() => toggle(c)} disabled={busy} aria-pressed={c.hasPost}>
                    <span><b>{c.name}</b> <span className="muted">· {c.postCount} look{c.postCount === 1 ? '' : 's'}</span></span>
                    <span className="tick" aria-hidden="true">{c.hasPost ? '✓' : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={create} noValidate className="mt-4 flex flex-col items-center gap-3">
            <p className="muted !m-0 text-sm">Or create a new collection</p>
            <input aria-label="New collection name" maxLength={50} value={name}
              onChange={e => { setName(e.target.value); setErr(''); }}
              placeholder="New collection name (e.g. Date night ideas)" />
            {err && <p className="field-error !m-0 text-center" role="alert">{err}</p>}
            <button className="btn small" disabled={busy}>{busy ? 'Saving…' : 'Create and save'}</button>
          </form>

          <p className="mt-3 text-center text-sm"><Link to="/collections" className="link">Manage collections</Link></p>
        </Modal>
      )}
    </>
  );
}