import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PostCard from '../components/PostCard.jsx';

export default function Profile() {
  const { user, refresh, logout } = useAuth();
  const nav = useNavigate();
  const [bio, setBio] = useState(user.bio || '');
  const [skin, setSkin] = useState(user.skin || { tone: '', undertone: '', type: '' });
  const [showSkin, setShowSkin] = useState(!!user.showSkin);
  const [posts, setPosts] = useState([]);
  const [stats, setStats] = useState({ followers: 0, following: 0 });
  const [msg, setMsg] = useState('');
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    api('/posts?author=' + user.username).then(setPosts).catch(() => {});
    api('/users/' + user.username).then(setStats).catch(() => {});
  }, [user.username]);

  const say = (text, error = false) => { setMsg(text); setIsError(error); };

  const save = async (e) => {
    e.preventDefault();
    try {
      await api('/auth/me', { method: 'PATCH', body: { bio, skin, showSkin } });
      await refresh();
      say('Saved.');
    } catch (e) { say(e.message, true); }
  };

  const clearSkin = () => {
    setSkin({ tone: '', undertone: '', type: '' });
    setShowSkin(false);
    say('Cleared. Press Save profile to confirm.');
  };

  const removeAccount = async () => {
    if (!confirm('Delete your account, posts, and comments? This cannot be undone.')) return;
    try { await api('/auth/me', { method: 'DELETE' }); logout(); nav('/'); }
    catch (e) { say(e.message, true); }
  };

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1>@{user.username}</h1>
        <Link to={`/u/${user.username}`} className="link">View my public profile</Link>
      </div>
      <p className="muted">
        <b>{stats.followers}</b> followers · <b>{stats.following}</b> following · <b>{posts.length}</b> looks
      </p>

      <section className="window mt-4 max-w-xl">
        <div className="window-title">PROFILE.EXE</div>
        <form className="window-body" onSubmit={save}>
          <label>Bio
            <textarea rows={2} maxLength={200} value={bio} onChange={e => setBio(e.target.value)}
              placeholder="Tell people about yourself (up to 200 characters)" />
          </label>

          <p className="muted">
            Skin details are optional. They help others see which looks might suit you.
            You can hide or clear them any time.
          </p>

          <label>Skin tone
            <input value={skin.tone} maxLength={30} onChange={e => setSkin({ ...skin, tone: e.target.value })}
              placeholder="e.g. fair, medium, deep" />
          </label>
          <label>Undertone
            <input value={skin.undertone} maxLength={30} onChange={e => setSkin({ ...skin, undertone: e.target.value })}
              placeholder="warm, cool, or neutral" />
          </label>
          <label>Skin type
            <input value={skin.type} maxLength={30} onChange={e => setSkin({ ...skin, type: e.target.value })}
              placeholder="oily, dry, combination, or normal" />
          </label>

          <label className="check">
            <input type="checkbox" checked={showSkin} onChange={e => setShowSkin(e.target.checked)} />
            Show these details on my public profile
          </label>

          <div className="actions">
            <button className="btn small">Save profile</button>
            <button type="button" className="link danger" onClick={clearSkin}>Clear skin details</button>
          </div>
          {msg && <p className={isError ? 'error' : 'notice'} role="status">{msg}</p>}
        </form>
      </section>

      <h2 className="mt-8">Your looks</h2>
      {posts.length === 0
        ? <p className="empty">You haven’t posted a look yet.</p>
        : <div className="grid">{posts.map(p => <PostCard key={p.id} post={p} />)}</div>}

      <section className="panel max-w-xl">
        <h3>Delete account</h3>
        <p className="muted">Removes your account, looks, comments, and dupes.</p>
        <button type="button" className="btn small danger-btn" onClick={removeAccount}>Delete my account and data</button>
      </section>
    </>
  );
}