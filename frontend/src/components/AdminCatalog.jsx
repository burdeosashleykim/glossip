import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { peso } from '../utils/format.js';
import ProductImage from './ProductImage.jsx';
import Modal from './Modal.jsx';
import { useToast } from './Toast.jsx';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

function AddProductDialog({ filters, onClose, onAdded }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [f, setF] = useState({ brand: '', name: '', category: '', finish: '', shade: '', price: '' });
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!photo) { setPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErr(''); };

  const pick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!TYPES.includes(file.type)) return setErr('Use a JPG, PNG, or WEBP photo.');
    if (file.size > MAX_BYTES) return setErr('That photo is over 5 MB.');
    setErr(''); setPhoto(file);
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem =
      !f.brand.trim() ? 'Enter the brand.' :
      !f.name.trim() ? 'Enter the product name.' :
      !f.category.trim() ? 'Enter the category.' :
      f.price === '' || !(Number(f.price) >= 0) ? 'Enter a valid price (0 or more).' : '';
    if (problem) return setErr(problem);

    setBusy(true); setErr('');
    try {
      const form = new FormData();
      Object.entries(f).forEach(([k, v]) => form.append(k, v));
      if (photo) form.append('image', photo);
      await api('/admin/products', { method: 'POST', form });
      toast('Product added to the catalog.');
      onAdded();
      onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  const field = (k, label, extra = {}) => (
    <label>{label}<input value={f[k]} onChange={set(k)} {...extra} /></label>
  );

  return (
    <Modal title="Add a product" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <datalist id="ad-brands">{filters.brands.map(o => <option key={o} value={o} />)}</datalist>
        <datalist id="ad-cats">{filters.categories.map(o => <option key={o} value={o} />)}</datalist>
        <datalist id="ad-fin">{filters.finishes.map(o => <option key={o} value={o} />)}</datalist>

        <div className="flex flex-wrap gap-x-3">
          <div className="min-w-[10rem] flex-1">{field('brand', 'Brand', { list: 'ad-brands', placeholder: 'e.g. Maybelline' })}</div>
          <div className="min-w-[10rem] flex-1">{field('name', 'Product name', { placeholder: 'Enter the product name' })}</div>
        </div>
        <div className="flex flex-wrap gap-x-3">
          <div className="min-w-[10rem] flex-1">{field('category', 'Category', { list: 'ad-cats', placeholder: 'e.g. Lipstick' })}</div>
          <div className="min-w-[10rem] flex-1">{field('finish', 'Finish (optional)', { list: 'ad-fin', placeholder: 'e.g. matte' })}</div>
        </div>
        <div className="flex flex-wrap gap-x-3">
          <div className="min-w-[10rem] flex-1">{field('shade', 'Shade (optional)', { placeholder: 'e.g. 220 Natural Beige' })}</div>
          <div className="min-w-[10rem] flex-1">{field('price', 'Price (PHP)', { type: 'number', min: '0', placeholder: 'e.g. 399' })}</div>
        </div>

        <div className="mt-2 flex items-center gap-3">
          <ProductImage src={preview} alt="" className="h-16 w-16 shrink-0 rounded-xl" />
          <div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
            <button type="button" className="btn ghost small" onClick={() => fileRef.current?.click()}>
              {photo ? 'Change photo' : 'Add photo (optional)'}
            </button>
            {photo && <button type="button" className="link danger ml-3" onClick={() => setPhoto(null)}>Remove</button>}
            <p className="field-hint !m-0">JPG, PNG, or WEBP, up to 5 MB.</p>
          </div>
        </div>

        {err && <p className="field-error" role="alert">{err}</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn ghost small" onClick={onClose}>Cancel</button>
          <button className="btn small" disabled={busy}>{busy ? 'Adding…' : 'Add product'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminCatalog() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [filters, setFilters] = useState({ brands: [], categories: [], finishes: [] });
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const fileRef = useRef(null);
  const targetId = useRef(null);

  const load = useCallback(
    () => api('/admin/products').then(setList).catch(e => { toast(e.message, 'error'); setList([]); }),
    [toast]
  );
  useEffect(() => {
    load();
    api('/products/filters').then(setFilters).catch(() => {});
  }, [load]);

  const pick = (id) => { targetId.current = id; fileRef.current?.click(); };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const id = targetId.current;
    if (!file || !id) return;
    if (!TYPES.includes(file.type)) return toast('Use a JPG, PNG, or WEBP photo.', 'error');
    if (file.size > MAX_BYTES) return toast('That photo is over 5 MB.', 'error');
    setBusyId(id);
    try {
      const form = new FormData();
      form.append('image', file);
      await api(`/admin/products/${id}/image`, { method: 'POST', form });
      toast('Product photo saved.');
      await load();
    } catch (err) { toast(err.message, 'error'); }
    setBusyId(null);
  };

  const remove = async (p) => {
    try {
      await api(`/admin/products/${p.id}/image`, { method: 'DELETE' });
      toast('Photo removed.');
      await load();
    } catch (err) { toast(err.message, 'error'); }
  };

  const needle = q.trim().toLowerCase();
  const shown = (list || []).filter(p => !needle || `${p.brand} ${p.name} ${p.shade || ''}`.toLowerCase().includes(needle));

  return (
    <section className="panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="!mb-1">Catalog</h3>
          <p className="muted !m-0">Add products and give each one a photo. Photos show on the product cards and pages.</p>
        </div>
        <button type="button" className="btn small" onClick={() => setAdding(true)}>+ Add product</button>
      </div>

      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onFile} />
      <input className="mt-3" aria-label="Search catalog" placeholder="Search the catalog" value={q} onChange={e => setQ(e.target.value)} />

      {list === null ? <p className="muted mt-3">Loading…</p> : shown.length === 0 ? (
        <p className="empty mt-3">No products found.</p>
      ) : (
        <ul className="plain mt-3">
          {shown.map(p => (
            <li key={p.id} className="row">
              <div className="flex min-w-0 items-center gap-3">
                <ProductImage src={p.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl" />
                <span className="min-w-0">
                  <b>{p.brand} {p.name}</b>
                  <span className="muted block text-sm">{p.shade ? `${p.shade} · ` : ''}{peso(p.price)}</span>
                </span>
              </div>
              <button type="button" className="btn small" disabled={busyId === p.id} onClick={() => pick(p.id)}>
                {busyId === p.id ? 'Uploading…' : p.imageUrl ? 'Replace photo' : 'Upload photo'}
              </button>
              {p.imageUrl && <button type="button" className="link danger" onClick={() => remove(p)}>Remove photo</button>}
            </li>
          ))}
        </ul>
      )}

      {adding && <AddProductDialog filters={filters} onClose={() => setAdding(false)} onAdded={load} />}
    </section>
  );
}