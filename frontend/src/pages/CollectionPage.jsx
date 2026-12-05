import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import MeatballMenu from '../components/MeatballMenu.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import CollectionNameDialog from '../components/CollectionNameDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { rememberFeed } from '../hooks/usePostSwipe.js';

export default function CollectionPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [c, setC] = useState(null);
  const [err, setErr] = useState('');
  const [dialog, setDialog] = useState(null);   

  const load = useCallback(() => api('/collections/' + id).then(d => {
    setC(d);
    rememberFeed(d.posts.map(p => p.id));
  }).catch(e => setErr(e.message)), [id]);

  useEffect(() => { load(); }, [load]);

  const rename = async (name) => {
    await api('/collections/' + id, { method: 'PATCH', body: { name } });
    toast('Collection renamed.');
    setDialog(null);
    await load();
  };
  const remove = async () => {
    setDialog(null);
    try {
      await api('/collections/' + id, { method: 'DELETE' });
      toast('Collection deleted.');
      nav('/collections');
    } catch (e) { toast(e.message, 'error'); }
  };
  const removePost = async (pid) => {
    try {
      await api(`/collections/${id}/posts/${pid}`, { method: 'DELETE' });
      toast('Removed from this collection.');
      await load();
    } catch (e) { toast(e.message, 'error'); }
  };

  if (err) return <p className="error">{err}</p>;
  if (!c) return <p className="muted">Loading…</p>;

  return (
    <>
      <Link to="/collections" className="btn ghost small mb-3 inline-flex items-center gap-2">← All collections</Link>

      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="!mb-1">{c.name}</h1>
          <p className="muted !m-0">{c.posts.length} look{c.posts.length === 1 ? '' : 's'}</p>
        </div>
        <MeatballMenu label="Collection options" items={[
          { label: 'Rename', onClick: () => setDialog('rename') },
          { label: 'Delete', danger: true, onClick: () => setDialog('delete') },
        ]} />
      </div>

      {c.posts.length === 0 ? (
        <p className="empty">Nothing saved here yet. Press Save on a look to add it.</p>
      ) : (
        <div className="grid looks">
          {c.posts.map(p => (
            <div key={p.id} className="relative">
              <Link to={`/post/${p.id}`} className="card">
                {p.image && <img src={p.image} alt={p.title} loading="lazy" />}
                <div className="card-body"><h3 title={p.title}>{p.title}</h3></div>
              </Link>
              <div className="absolute right-3 top-3 rounded-full bg-white/90 shadow">
                <MeatballMenu label={`Options for ${p.title}`}
                  items={[{ label: 'Remove from collection', danger: true, onClick: () => removePost(p.id) }]} />
              </div>
            </div>
          ))}
        </div>
      )}

      {dialog === 'rename' && (
        <CollectionNameDialog title="Rename collection" initial={c.name} confirmLabel="Save"
          onSubmit={rename} onClose={() => setDialog(null)} />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog title="Delete collection?"
          message={`“${c.name}” will be deleted. The looks inside are not deleted.`}
          onClose={() => setDialog(null)} onConfirm={remove} />
      )}
    </>
  );
}