import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { peso } from '../utils/format.js';
import Modal from '../components/Modal.jsx';
import ProductImage from '../components/ProductImage.jsx';

export default function MyKit() {
  const [tab, setTab] = useState('kit'); // kit | wishlist
  const [kit, setKit] = useState(null);
  const [wish, setWish] = useState(null);
  const [err, setErr] = useState('');
  const [confirm, setConfirm] = useState(null); // { path, id, name }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setErr('');
      const [k, w] = await Promise.all([api('/kit'), api('/wishlist')]);
      setKit(k); setWish(w);
    } catch (e) { setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const doRemove = async () => {
    setBusy(true);
    try { await api(`${confirm.path}/${confirm.id}`, { method: 'DELETE' }); await load(); }
    catch (e) { setErr(e.message); }
    setConfirm(null);
    setBusy(false);
  };

  const tabBtn = (v, label, n) => (
    <button type="button" role="tab" aria-selected={tab === v} className={'tab' + (tab === v ? ' on' : '')} onClick={() => setTab(v)}>
      {label}{n !== undefined && n !== null ? ` (${n})` : ''}
    </button>
  );

  // Product cards, the same as on the Products & dupes page.
  // The X uses flex (not "grid") because App.css already defines a .grid class that would break it.
  const list = (items, path, empty) => items === null ? <p className="muted">Loading…</p> :
    items.length === 0 ? <p className="empty">{empty} <Link to="/products" className="link">Browse products</Link></p> : (
      <div className="grid catalog">
        {items.map(p => (
          <div key={p.id} className="relative transition hover:-translate-y-1">
            <Link to={`/products/${p.id}`} className="panel product !m-0 flex h-full flex-col !p-2">
              <ProductImage src={p.imageUrl} alt={`${p.brand} ${p.name}`}
                className="aspect-[4/5] w-full rounded-[18px] !text-5xl" />
              <div className="flex flex-1 flex-col px-2 pb-2 pt-3">
                <h3 className="line-clamp-2 min-h-[2.3em] !mb-1">{p.name}</h3>
                <p className="muted !m-0 truncate text-sm">{p.brand}{p.shade ? ` · ${p.shade}` : ''}</p>
                <p className="chips !mb-2 !mt-2">
                  <span className="chip">{p.category}</span>
                  {p.finish && <span className="chip">{p.finish}</span>}
                </p>
                <b className="price mt-auto text-lg">{peso(p.price)}</b>
              </div>
            </Link>
            <button type="button" aria-label={`Remove ${p.name}`} title="Remove"
              onClick={() => setConfirm({ path, id: p.id, name: `${p.brand} ${p.name}` })}
              className="absolute right-4 top-4 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-white/95 p-0 text-base font-bold leading-none text-maroon shadow-md transition hover:bg-maroon hover:text-white">
              ✕
            </button>
          </div>
        ))}
      </div>
    );

  return (
    <>
      <h1>My Kit</h1>
      <p className="muted mb-4">Keep track of what you own and what you want to try.</p>
      {err && <p className="error">{err}</p>}

      <div className="tabs" role="tablist" aria-label="Kit sections">
        {tabBtn('kit', 'What I own', kit?.length)}
        {tabBtn('wishlist', 'Wishlist', wish?.length)}
      </div>

      <section className="panel">
        {tab === 'kit' && list(kit, '/kit', 'Your kit is empty.')}
        {tab === 'wishlist' && list(wish, '/wishlist', 'Nothing on your wishlist yet.')}
      </section>

      {confirm && (
        <Modal title="Remove product" onClose={() => setConfirm(null)}>
          <p>Do you want to remove this product?</p>
          <p className="muted"><b>{confirm.name}</b></p>
          <div className="actions">
            <button type="button" className="btn small" onClick={doRemove} disabled={busy}>Yes</button>
            <button type="button" className="btn ghost small" onClick={() => setConfirm(null)}>No</button>
          </div>
        </Modal>
      )}
    </>
  );
}