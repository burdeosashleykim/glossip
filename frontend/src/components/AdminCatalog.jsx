import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { peso } from '../utils/format.js';
import ProductImage from './ProductImage.jsx';
import Modal from './Modal.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import MeatballMenu from './MeatballMenu.jsx';
import PhotoCropper from './PhotoCropper.jsx';
import { useToast } from './Toast.jsx';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;
const NEW = '__new__';

function PickField({ label, value, options, onChange, placeholder, emptyLabel }) {
  const [custom, setCustom] = useState(() => !!value && !options.includes(value));

  if (custom) {
    return (
      <div>
        <label style={{ marginBottom: '.3rem' }}>
          {label}
          <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
        </label>
        <button type="button" className="link mb-2 text-sm" onClick={() => { setCustom(false); onChange(''); }}>
          Pick from the list instead
        </button>
      </div>
    );
  }

  return (
    <label>
      {label}
      <select value={value} onChange={e => {
        if (e.target.value === NEW) { setCustom(true); onChange(''); }
        else onChange(e.target.value);
      }}>
        <option value="">{emptyLabel}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
        <option value={NEW}>＋ Add new…</option>
      </select>
    </label>
  );
}

function ProductDialog({ product, filters, onClose, onSaved }) {
  const editing = !!product;
  const toast = useToast();
  const fileRef = useRef(null);
  const [f, setF] = useState({
    brand: product?.brand || '',
    name: product?.name || '',
    category: product?.category || '',
    finish: product?.finish || '',
    shade: product?.shade || '',
    price: product ? String(product.price ?? '') : '',
  });
  const [photo, setPhoto] = useState(null);       
  const [dropOld, setDropOld] = useState(false);   
  const [cropFile, setCropFile] = useState(null);  
  const [preview, setPreview] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!photo) { setPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const shownPhoto = preview || (!dropOld && product?.imageUrl) || '';

  const setVal = (k) => (v) => { setF(prev => ({ ...prev, [k]: v })); setErr(''); };
  const onInput = (k) => (e) => setVal(k)(e.target.value);

  const pick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!TYPES.includes(file.type)) return setErr('Use a JPG, PNG, or WEBP photo.');
    if (file.size > MAX_BYTES) return setErr('That photo is over 5 MB.');
    setErr('');
    setCropFile(file);   
  };

  const removePhoto = () => { setPhoto(null); if (product?.imageUrl) setDropOld(true); };

  const submit = async (e) => {
    e.preventDefault();
    const problem =
      !f.brand.trim() ? 'Choose or enter the brand.' :
      !f.name.trim() ? 'Enter the product name.' :
      !f.category.trim() ? 'Choose or enter the category.' :
      f.price === '' || !(Number(f.price) >= 0) ? 'Enter a valid price (0 or more).' : '';
    if (problem) return setErr(problem);

    setBusy(true); setErr('');
    try {
      const form = new FormData();
      Object.entries(f).forEach(([k, v]) => form.append(k, v));
      if (photo) form.append('image', photo);
      else if (editing && dropOld) form.append('removeImage', '1');

      if (editing) await api(`/admin/products/${product.id}`, { method: 'PUT', form });
      else await api('/admin/products', { method: 'POST', form });

      toast(editing ? 'Product updated.' : 'Product added to the catalog.');
      onSaved();
      onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  if (cropFile) {
    return (
      <Modal title="Adjust photo" onClose={() => setCropFile(null)}>
        <PhotoCropper
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onDone={(file) => { setPhoto(file); setDropOld(false); setCropFile(null); }}
        />
      </Modal>
    );
  }

  return (
    <Modal title={editing ? 'Edit product' : 'Add a product'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {/* photo first */}
        <div className="flex items-center gap-3">
          <ProductImage src={shownPhoto} alt="" className="aspect-[4/5] w-20 shrink-0 rounded-xl" />
          <div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={pick} />
            <button type="button" className="btn ghost small" onClick={() => fileRef.current?.click()}>
              {shownPhoto ? 'Change photo' : 'Add photo (optional)'}
            </button>
            {shownPhoto && <button type="button" className="link danger ml-3" onClick={removePhoto}>Remove</button>}
            <p className="field-hint">JPG, PNG, or WEBP, up to 5 MB. You can resize it after choosing.</p>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-x-3">
          <div className="min-w-[10rem] flex-1">
            <PickField label="Brand" value={f.brand} options={filters.brands} onChange={setVal('brand')}
              placeholder="Type the new brand" emptyLabel="Select a brand" />
          </div>
          <div className="min-w-[10rem] flex-1">
            <label>Product name<input value={f.name} onChange={onInput('name')} placeholder="Enter the product name" /></label>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-3">
          <div className="min-w-[10rem] flex-1">
            <PickField label="Category" value={f.category} options={filters.categories} onChange={setVal('category')}
              placeholder="Type the new category" emptyLabel="Select a category" />
          </div>
          <div className="min-w-[10rem] flex-1">
            <PickField label="Finish (optional)" value={f.finish} options={filters.finishes} onChange={setVal('finish')}
              placeholder="Type the new finish" emptyLabel="None" />
          </div>
        </div>
        <div className="flex flex-wrap gap-x-3">
          <div className="min-w-[10rem] flex-1">
            <label>Shade (optional)<input value={f.shade} onChange={onInput('shade')} placeholder="e.g. 220 Natural Beige" /></label>
          </div>
          <div className="min-w-[10rem] flex-1">
            <label>Price (PHP)<input type="number" min="0" value={f.price} onChange={onInput('price')} placeholder="e.g. 399" /></label>
          </div>
        </div>

        {err && <p className="field-error" role="alert">{err}</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn ghost small" onClick={onClose}>Cancel</button>
          <button className="btn small" disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Add product'}
          </button>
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
  const [dialog, setDialog] = useState(null);    
  const [confirm, setConfirm] = useState(null);  

  const load = useCallback(
    () => api('/admin/products').then(setList).catch(e => { toast(e.message, 'error'); setList([]); }),
    [toast]
  );
  const loadFilters = useCallback(() => api('/products/filters').then(setFilters).catch(() => {}), []);
  useEffect(() => { load(); loadFilters(); }, [load, loadFilters]);
  const refresh = () => { load(); loadFilters(); };

  const doDelete = async (p) => {
    try {
      await api(`/admin/products/${p.id}`, { method: 'DELETE' });
      toast('Product deleted.');
      refresh();
    } catch (e) { toast(e.message, 'error'); }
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
        <button type="button" className="btn small" onClick={() => setDialog({ product: null })}>+ Add product</button>
      </div>

      <input className="mt-3" aria-label="Search catalog" placeholder="Search the catalog" value={q} onChange={e => setQ(e.target.value)} />

      {list === null ? <p className="muted mt-3">Loading…</p> : shown.length === 0 ? (
        <p className="empty mt-3">No products found.</p>
      ) : (
        <div className="grid catalog mt-3">
          {shown.map(p => (
            <div key={p.id} className="panel product relative !m-0 flex flex-col !p-2">
              <ProductImage src={p.imageUrl} alt={`${p.brand} ${p.name}`}
                className="aspect-[4/5] w-full rounded-[18px] !text-5xl" />
              <div className="absolute right-4 top-4 z-10 rounded-full bg-white/95 shadow-md">
                <MeatballMenu label={`Options for ${p.name}`} items={[
                  { label: 'Edit product', onClick: () => setDialog({ product: p }) },
                  { label: 'Delete product', danger: true, onClick: () => setConfirm(p) },
                ]} />
              </div>
              <div className="flex flex-1 flex-col px-2 pb-2 pt-3">
                <h3 className="line-clamp-2 min-h-[2.3em] !mb-1">{p.name}</h3>
                <p className="muted !m-0 truncate text-sm">{p.brand}{p.shade ? ` · ${p.shade}` : ''}</p>
                <b className="price mt-auto pt-2 text-lg">{peso(p.price)}</b>
              </div>
            </div>
          ))}
        </div>
      )}

      {dialog && (
        <ProductDialog
          key={dialog.product?.id ?? 'new'}
          product={dialog.product}
          filters={filters}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title="Delete this product?"
          message={`“${confirm.brand} ${confirm.name}” will be removed from the catalog.`}
          confirmLabel="Delete"
          onClose={() => setConfirm(null)}
          onConfirm={() => { const p = confirm; setConfirm(null); doDelete(p); }}
        />
      )}
    </section>
  );
}