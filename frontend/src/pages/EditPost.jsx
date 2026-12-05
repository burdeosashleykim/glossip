import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';

const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);

export default function EditPost() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [post, setPost] = useState(null);
  const [premade, setPremade] = useState([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/posts/' + id).then(p => {
      setPost(p); setTitle(p.title); setDescription(p.description || ''); setTags(p.tags);
    }).catch(e => setErr(e.message));
    api('/tags').then(t => setPremade(t.filter(x => x.premade))).catch(() => {});
  }, [id]);

  if (err && !post) return <p className="error">{err}</p>;
  if (!post) return <p className="muted">Loading…</p>;
  if (user.id !== post.author.id) return <p className="error">You can only edit your own looks.</p>;

  const addTag = (raw) => {
    const t = clean(raw);
    if (!t || tags.includes(t)) return;
    if (tags.length >= 10) return setErr('You can add up to 10 tags.');
    setTags([...tags, t]); setTagInput(''); setErr('');
  };
  const toggleTag = (t) => (tags.includes(t) ? setTags(tags.filter(x => x !== t)) : addTag(t));
  const groups = [...new Set(premade.map(t => t.group))];

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!title.trim()) return setErr('Give your look a title.');
    if (tags.length === 0) return setErr('Add at least one tag.');
    setBusy(true);
    try {
      await api('/posts/' + id, { method: 'PATCH', body: { title, description, tags } });
      toast('Changes saved.');
      nav('/post/' + id);
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <section className="window mx-auto max-w-2xl">
      <div className="window-title">EDIT.EXE</div>
      <form className="window-body" onSubmit={submit} noValidate>
        <h2>Edit your look</h2>
        <p className="muted">Photos and products stay as posted. To change them, delete the look and post it again.</p>
        {err && <p className="error" role="alert">{err}</p>}

        <label>Title
          <input value={title} maxLength={80} onChange={e => setTitle(e.target.value)} placeholder="Give your look a title (up to 80 characters)" />
        </label>
        <label>Description
          <textarea rows={3} maxLength={500} value={description} onChange={e => setDescription(e.target.value)} placeholder="Tell us about the look (up to 500 characters)" />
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
          {tags.length > 0 && (
            <p className="chips">Selected: {tags.map(t => <button type="button" key={t} className="chip on" onClick={() => toggleTag(t)}>#{t} ×</button>)}</p>
          )}
        </fieldset>

        <div className="actions">
          <button className="btn small" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
          <Link to={`/post/${id}`} className="link">Cancel</Link>
        </div>
      </form>
    </section>
  );
}