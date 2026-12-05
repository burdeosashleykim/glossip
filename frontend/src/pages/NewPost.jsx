import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { peso } from '../utils/format.js';
import { useToast } from '../components/Toast.jsx';

const MAX_PHOTOS = 4;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
const sameFile = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

export default function NewPost() {
  const nav = useNavigate();
  const toast = useToast();
  const fileRef = useRef(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [premade, setPremade] = useState([]);
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [suggest, setSuggest] = useState([]);
  const [productQ, setProductQ] = useState('');
  const [results, setResults] = useState([]);
  const [chosen, setChosen] = useState([]);   // products picked for this look
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('/tags').then(t => setPremade(t.filter(x => x.premade))).catch(() => {}); }, []);

  // preview URLs are created and released here
  useEffect(() => {
    const urls = files.map(f => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach(u => URL.revokeObjectURL(u));
  }, [files]);

  // suggest existing tags while typing so people reuse them
  useEffect(() => {
    if (!tagInput.trim()) { setSuggest([]); return; }
    api('/tags?q=' + encodeURIComponent(tagInput)).then(setSuggest).catch(() => {});
  }, [tagInput]);

  useEffect(() => {
    if (!productQ.trim()) { setResults([]); return; }
    api('/products?q=' + encodeURIComponent(productQ)).then(setResults).catch(() => {});
  }, [productQ]);

  // ----- photos -----
  const onFiles = (e) => {
    const picked = [...e.target.files];
    e.target.value = '';                       // lets you pick the same photo again later
    if (!picked.length) return;

    const accepted = [];
    let problem = '';
    for (const f of picked) {
      if (!TYPES.includes(f.type)) problem = `${f.name} is not a JPG, PNG, or WEBP photo.`;
      else if (f.size > MAX_BYTES) problem = `${f.name} is over 5 MB.`;
      else if ([...files, ...accepted].some(x => sameFile(x, f))) continue;   // already added
      else accepted.push(f);
    }
    const room = MAX_PHOTOS - files.length;
    if (accepted.length > room) problem = `A look can have up to ${MAX_PHOTOS} photos. The extra ones were skipped.`;
    if (accepted.length) setFiles([...files, ...accepted.slice(0, Math.max(room, 0))]);
    if (problem) toast(problem, 'error');
    setErr('');
  };
  const removePhoto = (i) => setFiles(files.filter((_, j) => j !== i));

  // ----- tags -----
  const addTag = (raw) => {
    const t = clean(raw);
    if (!t || tags.includes(t)) return;
    if (tags.length >= 10) { setErr('You can add up to 10 tags.'); return; }
    setTags([...tags, t]); setTagInput(''); setErr('');
  };
  const toggleTag = (t) => (tags.includes(t) ? setTags(tags.filter(x => x !== t)) : addTag(t));

  // ----- products -----
  const addProduct = (p) => {
    if (chosen.some(c => c.id === p.id)) return;
    setChosen([...chosen, p]); setProductQ('');
  };
  const total = chosen.reduce((s, p) => s + Number(p.price), 0);

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (files.length === 0) return setErr('Add at least one photo.');
    if (!title.trim()) return setErr('Give your look a title.');
    if (tags.length === 0) return setErr('Add at least one tag.');

    setBusy(true);
    try {
      const form = new FormData();
      form.append('title', title);
      form.append('description', description);
      form.append('tags', JSON.stringify(tags));
      form.append('products', JSON.stringify(chosen.map(p => ({ productId: p.id }))));
      files.forEach(f => form.append('images', f));
      const post = await api('/posts', { method: 'POST', form });
      toast('Look posted!');
      nav('/post/' + post.id);
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  const groups = [...new Set(premade.map(t => t.group))];

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>Post a look</h2>
      {err && <p className="error" role="alert">{err}</p>}

      <fieldset>
        <legend>Photos ({files.length}/{MAX_PHOTOS})</legend>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={onFiles} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn small" onClick={() => fileRef.current?.click()}
            disabled={files.length >= MAX_PHOTOS}>
            + Add photos
          </button>
          <span className="muted text-sm">
            JPG, PNG, or WEBP, up to 5 MB each. Hold Ctrl or Shift to pick several at once.
          </span>
        </div>

        {files.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3">
            {files.map((f, i) => (
              <div key={f.name + f.size + i} className="relative">
                <img src={previews[i]} alt={`Photo ${i + 1}: ${f.name}`}
                  className="h-28 w-24 rounded-2xl border-2 border-blush object-cover" />
                {i === 0 && (
                  <span className="absolute bottom-1 left-1 rounded-full bg-white/90 px-2 text-xs font-bold text-maroon">Cover</span>
                )}
                <button type="button" onClick={() => removePhoto(i)} aria-label={`Remove photo ${i + 1}`}
                  className="absolute -right-2 -top-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 bg-maroon text-sm font-bold text-white">
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </fieldset>

      <label>Title
        <input value={title} maxLength={80} onChange={e => setTitle(e.target.value)}
          placeholder="Give your look a title (up to 80 characters)" />
      </label>
      <label>Description
        <textarea rows={3} maxLength={500} value={description} onChange={e => setDescription(e.target.value)}
          placeholder="Tell us about the look (up to 500 characters)" />
      </label>

      <fieldset>
        <legend>Tags (at least one)</legend>
        {groups.map(g => (
          <div key={g} className="tag-group">
            <span className="muted">{g}</span>
            <div className="chips">
              {premade.filter(t => t.group === g).map(t => (
                <button type="button" key={t.id} className={'chip' + (tags.includes(t.name) ? ' on' : '')} onClick={() => toggleTag(t.name)}>#{t.name}</button>
              ))}
            </div>
          </div>
        ))}
        <input aria-label="Custom tag" placeholder="Or type your own tag and press Enter" value={tagInput}
          onChange={e => setTagInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(tagInput); } }} />
        {suggest.length > 0 && (
          <div className="chips">{suggest.map(t => <button type="button" key={t.id} className="chip" onClick={() => addTag(t.name)}>#{t.name}</button>)}</div>
        )}
        {tags.length > 0 && (
          <p className="chips">Selected: {tags.map(t => <button type="button" key={t} className="chip on" onClick={() => toggleTag(t)}>#{t} ×</button>)}</p>
        )}
      </fieldset>

      <fieldset>
        <legend>Products used</legend>
        <input aria-label="Search the product catalog" placeholder="Search the product catalog" value={productQ} onChange={e => setProductQ(e.target.value)} />
        {results.length > 0 && (
          <ul className="results">
            {results.slice(0, 6).map(p => (
              <li key={p.id}>
                <button type="button" className="link" onClick={() => addProduct(p)}>
                  {p.brand} {p.name}{p.shade ? ` (${p.shade})` : ''} · {peso(p.price)}
                </button>
              </li>
            ))}
          </ul>
        )}
        {productQ && results.length === 0 && (
          <p className="muted">Not in the catalog? Request it from the ⋯ menu on the Products page and an admin will add it.</p>
        )}
        {chosen.map(p => (
          <div key={p.id} className="row">
            <span>{p.brand} {p.name}</span>
            <span>{peso(p.price)}</span>
            <button type="button" className="link danger" onClick={() => setChosen(chosen.filter(x => x.id !== p.id))}>Remove</button>
          </div>
        ))}
        {chosen.length > 0 && <p><b>Estimated total: {peso(total)}</b> <span className="muted">· real prices vary by store</span></p>}
      </fieldset>

      <button className="btn" disabled={busy}>{busy ? 'Posting…' : 'Post look'}</button>
    </form>
  );
}