import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PostCard from '../components/PostCard.jsx';
import Avatar from '../components/Avatar.jsx';
import MeatballMenu from '../components/MeatballMenu.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EditProfileDialog from '../components/EditProfileDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { rememberFeed } from '../hooks/usePostSwipe.js';

export default function PublicProfile({ username: forced }) {
  const params = useParams();
  const username = forced ?? params.username;
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [posts, setPosts] = useState([]);
  const [err, setErr] = useState('');
  const [dialog, setDialog] = useState(null);  
  
const load = useCallback(async () => {
  try {
    setErr('');
    setData(await api('/users/' + encodeURIComponent(username)));
    const list = await api('/posts?author=' + encodeURIComponent(username));
    setPosts(list);
    rememberFeed(list.map(p => p.id));
  } catch (e) { setErr(e.message); }
}, [username]);

useEffect(() => { load(); }, [load]);

  const follow = async () => {
    try {
      const r = await api(`/users/${username}/follow`, { method: 'POST' });
      toast(r.following ? `You’re now following @${username}.` : `Unfollowed @${username}.`);
      await load();
    } catch (e) { toast(e.message, 'error'); }
  };
  

  const deleteAccount = async () => {
    try {
      await api('/auth/me', { method: 'DELETE' });
      toast('Your account has been deleted.');
      logout();
      nav('/');
    } catch (e) { toast(e.message, 'error'); }
  };

  if (err) return <p className="error">{err}</p>;
  const stale = data && data.user.username.toLowerCase() !== String(username).toLowerCase();
  if (!data || stale) return <p className="muted">Loading…</p>;

  const u = data.user;
  const isMe = user?.id === u.id;
  const hasSkin = u.skin && (u.skin.tone || u.skin.undertone || u.skin.type);

  return (
    <>
      <section className="window">
        <div className="window-title">@{u.username}</div>
        <div className="window-body">
          <div className="flex items-start gap-4">
            <Avatar name={u.username} src={u.avatarUrl} size={104} />
            <div className="min-w-0 flex-1">
              <h1 className="!mb-1">@{u.username}</h1>
              {u.bio ? <p className="!mt-0">{u.bio}</p> : isMe && <p className="muted !mt-0">You haven’t added a bio yet.</p>}
              <p className="muted">
                <b>{data.followers}</b> followers · <b>{data.following}</b> following · <b>{data.posts}</b> looks
              </p>
              {hasSkin && (
                <>
                  <p className="chips" aria-label="Skin details">
                    {u.skin.tone && <span className="chip">tone: {u.skin.tone}</span>}
                    {u.skin.undertone && <span className="chip">undertone: {u.skin.undertone}</span>}
                    {u.skin.type && <span className="chip">skin: {u.skin.type}</span>}
                  </p>
                  {isMe && !u.showSkin && <p className="field-hint !mt-0">Only you can see these details.</p>}
                </>
              )}
              <div className="actions">
                {isMe ? (
                  <button type="button" className="btn small" onClick={() => setDialog('edit')}>Edit profile</button>
                ) : user && !['admin', 'moderator'].includes(user.role) && (
                  <button type="button" className={'btn small' + (data.isFollowing ? ' ghost' : '')} onClick={follow}>
                    {data.isFollowing ? 'Following ✓' : 'Follow'}
                  </button>
                )}
              </div>
            </div>
            {isMe && (
              <MeatballMenu label="Profile options"
                items={[{ label: 'Delete account', danger: true, onClick: () => setDialog('delete') }]} />
            )}
          </div>
        </div>
      </section>

      <h2 className="mt-8">{isMe ? 'Your looks' : 'Looks'}</h2>
      {posts.length === 0
        ? <p className="empty">{isMe ? 'You haven’t posted a look yet.' : 'No looks yet.'}</p>
        : <div className="grid looks">{posts.map(p => <PostCard key={p.id} post={p} />)}</div>}

      {dialog === 'edit' && <EditProfileDialog onClose={() => setDialog(null)} onSaved={load} />}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="Delete your account?"
          message="This removes your account, looks, comments, and dupes. This cannot be undone."
          confirmLabel="Delete my account"
          onClose={() => setDialog(null)}
          onConfirm={() => { setDialog(null); deleteAccount(); }}
        />
      )}
    </>
  );
}