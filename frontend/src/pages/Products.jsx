import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { peso } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import Modal from '../components/Modal.jsx';
import ProductImage from '../components/ProductImage.jsx';
import MeatballMenu from '../components/MeatballMenu.jsx';
import { useToast } from '../components/Toast.jsx';

const ico = {
  viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2,
  strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
  width: 20, height: 20, style: { display: 'block', flexShrink: 0 },
};
const SearchIcon = () => <svg {...ico}><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>;
const FilterIcon = () => (
  <svg {...ico}>
    <line x1="4" y1="6" x2="20" y2="6" /><line x1="7" y1="12" x2="17" y2="12" /><line x1="10" y1="18" x2="14" y2="18" />
  </svg>
);

const FILTER_KEYS = ['brand', 'category', 'finish', 'maxPrice'];
const EMPTY_FILTERS = { brand: '', category: '', finish: '', maxPrice: '' };

export default function Products() {
  const { user } = useAuth();
  const isStaff = ['admin', 'moderator'].includes(user?.role);
  const toast = useToast();
  const [filters, setFilters] = useState({ brands: [], categories: [], finishes: [] });
  const [f, setF] = useState({ q: '', ...EMPTY_FILTERS });
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(false);       
  const [req, setReq] = useState(null);          
  const [reqErr, setReqErr] = useState('');
  const [busy, setBusy] = useState(false);
  const filterBox = useRef(null);

  useEffect(() => { api('/products/filters').then(setFilters).catch(e => setErr(e.message)); }, []);
  useEffect(() => {
    const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    setErr('');
    api('/products?' + p).then(setList).catch(e => { setErr(e.message); setList([]); });
  }, [f]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (!filterBox.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const activeKeys = FILTER_KEYS.filter(k => f[k]);
  const clearFilters = () => setF({ ...f, ...EMPTY_FILTERS });

  const sel = (k, opts, label) => (
    <label className="!m-0 min-w-[10rem] flex-1 basis-40 text-sm">
      {label}
      <select value={f[k]} onChange={set(k)}>
        <option value="">Any</option>
        {opts.map(o => <option key={o}>{o}</option>)}
      </select>
    </label>
  );

  const openRequest = () => { setReqErr(''); setReq({}); };
  const submitReq = async (e) => {
    e.preventDefault(); setReqErr('');
    const r = req || {};
    const problem =
      !r.brand?.trim() ? 'Enter the brand.' :
      !r.name?.trim() ? 'Enter the product name.' :
      !r.category?.trim() ? 'Enter the category.' :
      r.price === undefined || r.price === '' || !(Number(r.price) >= 0) ? 'Enter a valid price (0 or more).' : '';
    if (problem) return setReqErr(problem);

    setBusy(true);
    try {
      const res = await api('/products/request', { method: 'POST', body: { ...r, price: Number(r.price) } });
      toast(res.message);
      setReq(null);
    } catch (e) { setReqErr(e.message); }
    setBusy(false);
  };

  const field = (k, label, extra = {}) => (
    <label>
      {label}
      <input value={req[k] || ''} onChange={e => { setReq({ ...req, [k]: e.target.value }); setReqErr(''); }} {...extra} />
    </label>
  );

  return (
    <>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="!mb-1">Products &amp; dupes</h1>
          <p className="muted !m-0">Browse the catalog, check what a look costs, and find affordable alternatives.</p>
        </div>
        <MeatballMenu label="Product options" items={isStaff ? [] : [{ label: 'Request a product', onClick: openRequest }]} />
      </div>

      {/* Compact search + filter dropdown */}
      <div className="relative mb-3" ref={filterBox}>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft"><SearchIcon /></span>
          <input aria-label="Search brand, product, or shade" placeholder="Search brand, product, or shade"
            value={f.q} onChange={set('q')} className="!pl-11 !pr-16" />
          <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label="Filters"
            style={{ color: open || activeKeys.length ? '#fff' : '#B83556' }}
            className={`absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 transition ${open || activeKeys.length ? 'bg-maroon' : 'bg-blush-soft hover:bg-blush'}`}>
            <FilterIcon />
            {activeKeys.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-sky px-1 text-xs font-bold text-white">
                {activeKeys.length}
              </span>
            )}
          </button>
        </div>

        {open && (
          <div className="absolute left-0 right-0 top-full z-20 mt-2 rounded-3xl border-2 border-blush bg-white p-4 shadow-xl sm:left-auto sm:w-[26rem]">
            <div className="flex flex-wrap gap-3">
              {sel('brand', filters.brands, 'Brand')}
              {sel('category', filters.categories, 'Category')}
              {sel('finish', filters.finishes, 'Finish')}
              <label className="!m-0 min-w-[10rem] flex-1 basis-40 text-sm">
                Max price (PHP)
                <input type="number" min="0" placeholder="e.g. 500" value={f.maxPrice} onChange={set('maxPrice')} />
              </label>
            </div>
            <div className="mt-4 flex justify-between">
              <button type="button" className="link" onClick={clearFilters} disabled={!activeKeys.length}>Clear filters</button>
              <button type="button" className="btn small" onClick={() => setOpen(false)}>Done</button>
            </div>
          </div>
        )}
      </div>

      {/* Active filters as removable chips */}
      {activeKeys.length > 0 && (
        <div className="chips mb-3">
          {activeKeys.map(k => (
            <button key={k} type="button" className="chip on" onClick={() => setF({ ...f, [k]: '' })} aria-label={`Remove filter ${f[k]}`}>
              {k === 'maxPrice' ? `≤ ${peso(f[k])}` : f[k]} ✕
            </button>
          ))}
        </div>
      )}

      {err && <p className="error">{err}</p>}
      {list === null ? <p className="muted">Loading products…</p> : (
        <>
          <div className="grid products">
            {list.map(p => (
              <Link key={p.id} to={`/products/${p.id}`}
                className="panel product !m-0 flex flex-col !p-2 transition hover:-translate-y-1">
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
            ))}
          </div>
          {list.length === 0 && !err && <p className="empty">No products match those filters.</p>}
        </>
      )}

      {req && (
        <Modal title="Request a product" onClose={() => setReq(null)}>
          {!user ? (
            <p className="muted"><Link to="/login" className="link">Log in</Link> to request a missing product.</p>
          ) : (
            <form onSubmit={submitReq} noValidate>
              <p className="muted !m-0">Can’t find it in the catalog? An admin will review your request.</p>
              <datalist id="dl-brands">{filters.brands.map(o => <option key={o} value={o} />)}</datalist>
              <datalist id="dl-cats">{filters.categories.map(o => <option key={o} value={o} />)}</datalist>
              <datalist id="dl-fin">{filters.finishes.map(o => <option key={o} value={o} />)}</datalist>

              <div className="flex flex-wrap gap-x-3">
                <div className="min-w-[10rem] flex-1">{field('brand', 'Brand', { list: 'dl-brands', placeholder: 'e.g. Maybelline' })}</div>
                <div className="min-w-[10rem] flex-1">{field('name', 'Product name', { placeholder: 'Enter the product name' })}</div>
              </div>
              <div className="flex flex-wrap gap-x-3">
                <div className="min-w-[10rem] flex-1">{field('category', 'Category', { list: 'dl-cats', placeholder: 'e.g. Lipstick' })}</div>
                <div className="min-w-[10rem] flex-1">{field('finish', 'Finish (optional)', { list: 'dl-fin', placeholder: 'e.g. matte' })}</div>
              </div>
              <div className="flex flex-wrap gap-x-3">
                <div className="min-w-[10rem] flex-1">{field('shade', 'Shade (optional)', { placeholder: 'e.g. 220 Natural Beige' })}</div>
                <div className="min-w-[10rem] flex-1">{field('price', 'Price (PHP)', { type: 'number', min: '0', placeholder: 'e.g. 399' })}</div>
              </div>

              {reqErr && <p className="field-error" role="alert">{reqErr}</p>}
              <div className="actions">
                <button className="btn small" disabled={busy}>{busy ? 'Sending…' : 'Send for review'}</button>
                <button type="button" className="btn ghost small" onClick={() => setReq(null)}>Cancel</button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}