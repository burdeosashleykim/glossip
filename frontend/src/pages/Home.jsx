import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PostCard from '../components/PostCard.jsx';
import { rememberFeed } from '../hooks/usePostSwipe.js';

export default function Home() {
  const { user } = useAuth();
  const isStaff = ['admin', 'moderator'].includes(user?.role);
  const [params] = useSearchParams();
  const [posts, setPosts] = useState(null);
  const [tags, setTags] = useState([]);
  const [tag, setTag] = useState(params.get('tag') || '');
  const [q, setQ] = useState('');
  const [mode, setMode] = useState('latest'); 

  useEffect(() => { api('/tags').then(setTags).catch(() => {}); }, []);
  useEffect(() => { setTag(params.get('tag') || ''); setMode('latest'); }, [params]);

  const serverTag = mode === 'latest' ? tag : '';
  const serverQ = mode === 'latest' ? q : '';
  useEffect(() => {
    setPosts(null);
    let path;
    if (mode === 'trending') path = '/posts/trending';
    else if (mode === 'following') path = '/posts/feed';
    else {
      const p = new URLSearchParams();
      if (serverTag) p.set('tag', serverTag);
      if (serverQ) p.set('q', serverQ);
      path = '/posts?' + p;
    }
    api(path).then(setPosts).catch(() => setPosts([]));
  }, [mode, serverTag, serverQ]);

  const visible = useMemo(() => {
    if (!posts) return null;
    if (mode === 'latest') return posts;
    const needle = q.trim().toLowerCase();
    return posts.filter(p =>
      (!tag || p.tags.includes(tag)) &&
      (!needle || `${p.title} ${p.description || ''}`.toLowerCase().includes(needle))
    );
  }, [posts, mode, tag, q]);

  const ids = useMemo(() => (visible ? visible.map(p => p.id) : []), [visible]);
   useEffect(() => { if (visible) rememberFeed(visible.map(p => p.id)); }, [visible]);

  const tab = (value, label) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      className={'tab' + (mode === value ? ' on' : '')}
      onClick={() => setMode(value)}
    >
      {label}
    </button>
  );

  const filtering = !!(tag || q.trim());

  return (
    <>
      <div className="tabs" role="tablist" aria-label="Feed">
        {tab('latest', 'Latest')}
        {tab('trending', 'Trending this week')}
        {user && !isStaff && tab('following', 'Following')}
      </div>

      {/* search and tags stay visible on every tab */}
      <div className="toolbar">
        <input placeholder="Search looks" aria-label="Search looks" value={q} onChange={e => setQ(e.target.value)} />
        <div className="chips">
          <button type="button" className={'chip' + (tag === '' ? ' on' : '')} onClick={() => setTag('')}>All</button>
          {tags.slice(0, 14).map(t => (
            <button type="button" key={t.id} className={'chip' + (tag === t.name ? ' on' : '')} onClick={() => setTag(t.name)}>#{t.name}</button>
          ))}
        </div>
      </div>

      {visible === null ? <p className="muted">Loading looks…</p> :
        visible.length === 0 ? (
          <p className="empty">
            {filtering
              ? 'No looks match that search or tag here.'
              : mode === 'following'
                ? 'Your circle is quiet. Follow a few glam folks to fill it up.'
                : mode === 'trending'
                  ? 'Nothing is trending yet. Like a look to get it started.'
                  : 'No looks here yet. Be the first to post one.'}
            {!user && !filtering && mode === 'latest' && <> <Link to="/register" className="link">Join Glossip</Link></>}
          </p>
        ) : (
          <div className="grid looks">{visible.map(p => <PostCard key={p.id} post={p} list={ids} />)}</div>
        )}
    </>
  );
}