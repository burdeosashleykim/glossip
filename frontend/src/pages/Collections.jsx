import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import MeatballMenu from '../components/MeatballMenu.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import CollectionNameDialog from '../components/CollectionNameDialog.jsx';
import { useToast } from '../components/Toast.jsx';

export default function Collections() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [dialog, setDialog] = useState(null);   // { kind: 'new' | 'rename' | 'delete', c? }

  const load = useCallback(
    () => api('/collections').then(setList).catch(e => { toast(e.message, 'error'); setList([]); }),
    [toast]
  );
  useEffect(() => { load(); }, [load]);

  const create = async (name) => {
    await api('/collections', { method: 'POST', body: { name } });
    toast('Collection created.');
    setDialog(null);
    await load();
  };
  const rename = async (name) => {
    await api('/collections/' + dialog.c.id, { method: 'PATCH', body: { name } });
    toast('Collection renamed.');
    setDialog(null);
    await load();
  };
  const remove = async () => {
    const c = dialog.c;
    setDialog(null);
    try {
      await api('/collections/' + c.id, { method: 'DELETE' });
      toast('Collection deleted.');
      await load();
    } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="!mb-1">Collections</h1>
          <p className="muted !m-0">Save looks you love so you can find them again.</p>
        </div>
        <button type="button" className="btn small" onClick={() => setDialog({ kind: 'new' })}>+ New collection</button>
      </div>

      {list === null ? <p className="muted">Loading…</p> : list.length === 0 ? (
        <p className="empty">No collections yet. Press New collection, or press Save on any look.</p>
      ) : (
        <div className="grid looks">
          {list.map(c => (
            <div key={c.id} className="card">
              <div className="relative">
                {c.cover ? (
                  <img src={c.cover} alt={`Cover of ${c.name}`} loading="lazy" />
                ) : (
                  <div aria-hidden="true" style={{
                    aspectRatio: '4 / 5', borderRadius: 15, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: 'linear-gradient(135deg, #FBC9D6, #BFE0EE)', color: '#B83556', fontSize: '2.4rem',
                  }}>✿</div>
                )}
                <div className="absolute right-2 top-2 rounded-full bg-white/90 shadow">
                  <MeatballMenu label={`Options for ${c.name}`} items={[
                    { label: 'Rename', onClick: () => setDialog({ kind: 'rename', c }) },
                    { label: 'Delete', danger: true, onClick: () => setDialog({ kind: 'delete', c }) },
                  ]} />
                </div>
              </div>
              <div className="card-body">
                <h3 title={c.name}>{c.name}</h3>
                <p className="muted">{c.postCount} look{c.postCount === 1 ? '' : 's'}</p>
                <Link to={`/collections/${c.id}`} className="btn small mt-2 w-full">Open</Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {dialog?.kind === 'new' && (
        <CollectionNameDialog title="New collection" confirmLabel="Create" onSubmit={create} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'rename' && (
        <CollectionNameDialog title="Rename collection" initial={dialog.c.name} confirmLabel="Save"
          onSubmit={rename} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog title="Delete collection?"
          message={`“${dialog.c.name}” will be deleted. The looks inside are not deleted.`}
          onClose={() => setDialog(null)} onConfirm={remove} />
      )}
    </>
  );
}