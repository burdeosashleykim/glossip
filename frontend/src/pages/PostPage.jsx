import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { peso, timeAgo, shortDate } from '../utils/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import Avatar from '../components/Avatar.jsx';
import Carousel from '../components/Carousel.jsx';
import MeatballMenu from '../components/MeatballMenu.jsx';
import SaveToCollection from '../components/SaveToCollection.jsx';
import ReportDialog from '../components/ReportDialog.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';
import { Heart, Chat, Bag, Bookmark } from '../components/Icons.jsx';
import ProductImage from '../components/ProductImage.jsx';

const navIco = {
  width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.4,
  strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style: { display: 'block' },
};
const NAV_BTN = 'flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-blush bg-white p-0 text-maroon shadow-sm transition hover:bg-blush-soft disabled:cursor-not-allowed disabled:opacity-40';

export default function PostPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const { state, search } = useLocation();
  const toast = useToast();
  const [post, setPost] = useState(null);
  const [err, setErr] = useState('');
  const [following, setFollowing] = useState(false);
  const [showProducts, setShowProducts] = useState(false);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);  
  const [replyText, setReplyText] = useState('');
  const [openThreads, setOpenThreads] = useState({});
  const [editing, setEditing] = useState(null);
  const [editText, setEditText] = useState('');
  const [dialog, setDialog] = useState(null);     
  const commentsRef = useRef(null);

  const focusId = Number(new URLSearchParams(search).get('comment')) || null;
  const focusedFor = useRef(null);

  const load = useCallback(() => api('/posts/' + id).then(setPost).catch(e => setErr(e.message)), [id]);
  useEffect(() => { load(); }, [load]);

  const authorName = post?.author.username;
  const ownerId = post?.author.id;
  useEffect(() => {
    if (!user || !authorName || user.id === ownerId) { setFollowing(false); return; }
    api('/users/' + authorName).then(d => setFollowing(d.isFollowing)).catch(() => {});
  }, [user, authorName, ownerId]);

  const list = Array.isArray(state?.list) ? state.list : null;
  const at = list ? list.indexOf(Number(id)) : -1;
  const prevId = at > 0 ? list[at - 1] : null;
  const nextId = at >= 0 && at < list.length - 1 ? list[at + 1] : null;
  const mediaRef = useRef(null);
  const wheelLock = useRef(0);
  const touchStart = useRef(null);
  const ready = !!post;
  const go = useCallback((to) => nav(`/post/${to}`, { state: { list }, replace: true }), [nav, list]);

  useEffect(() => {
    setShowProducts(false); setText(''); setReplyTo(null); setReplyText('');
    setOpenThreads({}); setEditing(null); setDialog(null);
    window.scrollTo(0, 0);
  }, [id]);

  useEffect(() => {
    if (!focusId || !post || post.id !== Number(id)) return;
    const key = `${id}:${focusId}`;
    if (focusedFor.current === key) return;
    const c = post.comments.find(x => x.id === focusId);
    if (!c) return;
    focusedFor.current = key;
    if (c.parentId) setOpenThreads(o => ({ ...o, [c.parentId]: true }));
    const t = setTimeout(
      () => document.getElementById(`comment-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      200
    );
    return () => clearTimeout(t);
  }, [post, id, focusId]);

  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    const onWheel = (e) => {
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      if (Math.abs(dy) < 20 || Math.abs(dy) < Math.abs(e.deltaX)) return;
      const to = dy > 0 ? nextId : prevId;
      if (!to) return;                      
      e.preventDefault();
      const now = Date.now();
      if (now < wheelLock.current) { wheelLock.current = Math.max(wheelLock.current, now + 200); return; }
      wheelLock.current = now + 600;        
      go(to);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [ready, prevId, nextId, go]);

  if (err) return <p className="error">{err}</p>;
  if (!post) return <p className="muted">Loading…</p>;

  const stale = post.id !== Number(id);      
  const isOwner = user?.id === post.author.id;
  const isStaff = ['admin', 'moderator'].includes(user?.role);

  const run = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, 'error'); } };
  const needLogin = (fn) => (...a) => (user ? fn(...a) : nav('/login'));
  const ask = (title, message, fn) => setDialog({ kind: 'confirm', title, message, fn });
  const askReport = (targetType, targetId, label) => setDialog({ kind: 'report', targetType, targetId, label });

  // ----- post actions -----
  const likePost = needLogin(run(async () => {
    const u = await api(`/posts/${id}/like`, { method: 'POST' });
    setPost(p => ({ ...p, likeCount: u.likeCount, liked: u.liked }));
  }));
  const follow = needLogin(run(async () => {
    const r = await api(`/users/${post.author.username}/follow`, { method: 'POST' });
    setFollowing(r.following);
    toast(r.following ? `You’re now following @${post.author.username}.` : `Unfollowed @${post.author.username}.`);
  }));
  const deletePost = run(async () => {
    await api('/posts/' + id, { method: 'DELETE' });
    toast('Look deleted.');
    nav('/');
  });

  // ----- comment actions -----
  const send = run(async (e) => {
    e.preventDefault();
    await api(`/posts/${id}/comments`, { method: 'POST', body: { text } });
    setText(''); toast('Comment posted.'); await load();
  });
  const sendReply = run(async (e) => {
    e.preventDefault();
    await api(`/posts/${id}/comments`, { method: 'POST', body: { text: replyText, parentId: replyTo.parentId } });
    setOpenThreads(o => ({ ...o, [replyTo.parentId]: true }));
    setReplyText(''); setReplyTo(null); toast('Reply posted.'); await load();
  });
  const saveEdit = run(async (e, cid) => {
    e.preventDefault();
    if (!editText.trim()) { toast('Write something first.', 'error'); return; }
    await api(`/posts/${id}/comments/${cid}`, { method: 'PATCH', body: { text: editText } });
    setEditing(null); toast('Comment updated.'); await load();
  });
  const likeComment = needLogin(run(async (cid) => {
    const r = await api(`/posts/${id}/comments/${cid}/like`, { method: 'POST' });
    setPost(p => ({ ...p, comments: p.comments.map(c => (c.id === cid ? { ...c, liked: r.liked, likeCount: r.likeCount } : c)) }));
  }));
  const deleteComment = run(async (cid) => {
    await api(`/posts/${id}/comments/${cid}`, { method: 'DELETE' });
    toast('Comment deleted.');
    await load();
  });

  const top = post.comments.filter(c => !c.parentId);
  const repliesOf = (cid) => post.comments.filter(c => c.parentId === cid);

  const postMenu = [];
  if (isOwner) postMenu.push({ label: 'Edit', onClick: () => nav(`/post/${post.id}/edit`) });
  if (user && !isOwner && !isStaff) postMenu.push({ label: 'Report', onClick: () => askReport('post', post.id, 'look') });
  if (isOwner || isStaff) {
    postMenu.push({
      label: 'Delete', danger: true,
      onClick: () => ask('Delete this look?', 'The photos, comments, and likes will be removed. This cannot be undone.', deletePost),
    });
  }

  const renderComment = (c, parent) => {
    const mine = user?.id === c.authorId;
    const kids = parent ? [] : repliesOf(c.id);

    const menu = [];
    if (mine) menu.push({ label: 'Edit', onClick: () => { setEditing(c.id); setEditText(c.text); } });
    if (user && !mine && !isStaff) menu.push({ label: 'Report', onClick: () => askReport('comment', c.id, 'comment') });
    if (mine || isOwner || isStaff) {
      menu.push({
        label: 'Delete', danger: true,
        onClick: () => ask('Delete this comment?',
          kids.length ? 'Its replies will be removed too.' : 'This cannot be undone.',
          () => deleteComment(c.id)),
      });
    }

    return (
      <div key={c.id} id={`comment-${c.id}`} className={'cmt' + (parent ? ' reply' : '')}
        style={c.id === focusId ? { background: '#FFF4F7', boxShadow: '0 0 0 2px #F6B8C8', borderRadius: 16, paddingLeft: '.6rem', paddingRight: '.6rem' } : undefined}>
        <Avatar name={c.author} src={c.authorAvatar} size={parent ? 28 : 36} />
        <div className="cmt-main">
          <div className="cmt-head">
            <Link to={`/u/${c.author}`} className="cmt-name">{c.author}</Link>
          </div>

          {editing === c.id ? (
            <form onSubmit={(e) => saveEdit(e, c.id)} className="mt-1">
              <input aria-label="Edit your comment" maxLength={400} value={editText} onChange={e => setEditText(e.target.value)} />
              <div className="actions">
                <button className="btn small">Save</button>
                <button type="button" className="link" onClick={() => setEditing(null)}>Cancel</button>
              </div>
            </form>
          ) : <p className="cmt-text">{c.text}</p>}

          <div className="cmt-meta">
            <span>{timeAgo(c.createdAt)}{c.editedAt ? ' · edited' : ''}</span>
            {user && !isStaff && editing !== c.id && (
              <button type="button" className="link-quiet" onClick={() => {
                setReplyTo({ parentId: parent ? parent.id : c.id, targetId: c.id, name: c.author });
                setReplyText(parent ? `@${c.author} ` : '');
              }}>Reply</button>
            )}
          </div>

          {replyTo?.targetId === c.id && (
            <form onSubmit={sendReply} className="cmt-input mt-2">
              <input aria-label={`Reply to ${c.author}`} maxLength={400} value={replyText}
                onChange={e => setReplyText(e.target.value)} placeholder={`Reply to @${c.author}`} required />
              <button className="btn small">Reply</button>
              <button type="button" className="link" onClick={() => setReplyTo(null)}>Cancel</button>
            </form>
          )}

          {kids.length > 0 && (
            <button type="button" className="link-quiet mt-1" aria-expanded={!!openThreads[c.id]}
              onClick={() => setOpenThreads(o => ({ ...o, [c.id]: !o[c.id] }))}>
              {openThreads[c.id] ? 'Hide replies' : `View ${kids.length} repl${kids.length === 1 ? 'y' : 'ies'}`}
            </button>
          )}
          {kids.length > 0 && openThreads[c.id] && (
            <div className="replies">{kids.map(k => renderComment(k, c))}</div>
          )}
        </div>

        <div className="cmt-side">
          <MeatballMenu items={menu} label="Comment options" />
          <button type="button" className={'heart-mini' + (c.liked ? ' on' : '')} onClick={() => likeComment(c.id)} disabled={isStaff}
            aria-pressed={c.liked} aria-label={`Like comment, ${c.likeCount} likes`}>
            <Heart filled={c.liked} /><span>{c.likeCount}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <article className={'viewer' + (stale ? ' pointer-events-none opacity-60' : '')}>
        <div
          className="viewer-media relative"
          ref={mediaRef}
          onKeyDown={(e) => {
            if (e.altKey || e.ctrlKey || e.metaKey) return;
            if (e.key === 'ArrowDown' && nextId) { e.preventDefault(); go(nextId); }
            if (e.key === 'ArrowUp' && prevId) { e.preventDefault(); go(prevId); }
          }}
          onTouchStart={(e) => { const t = e.touches[0]; touchStart.current = { x: t.clientX, y: t.clientY }; }}
          onTouchEnd={(e) => {
            const s = touchStart.current; touchStart.current = null;
            if (!s) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - s.x; const dy = t.clientY - s.y;
            if (Math.abs(dy) < 70 || Math.abs(dy) < Math.abs(dx) * 1.5) return;   
            const to = dy < 0 ? nextId : prevId;
            if (to) go(to);
          }}
        >
          <Carousel key={post.id} images={post.images} alt={post.title} />

          {(prevId || nextId) && (
            <>
              {/* on desktop the buttons sit in the gap between the photo and the comments; on phones they sit under the photo */}
              <div className="mt-3 flex items-center justify-center gap-3 min-[950px]:absolute min-[950px]:-right-[30px] min-[950px]:top-1/2 min-[950px]:z-10 min-[950px]:mt-0 min-[950px]:-translate-y-1/2 min-[950px]:flex-col min-[950px]:gap-2">
                <button type="button" className={NAV_BTN} disabled={!prevId} onClick={() => prevId && go(prevId)}
                  aria-label="Previous look" title="Previous look">
                  <svg {...navIco}><polyline points="18 15 12 9 6 15" /></svg>
                </button>
                <button type="button" className={NAV_BTN} disabled={!nextId} onClick={() => nextId && go(nextId)}
                  aria-label="Next look" title="Next look">
                  <svg {...navIco}><polyline points="6 9 12 15 18 9" /></svg>
                </button>
              </div>
              <p className="muted mt-1 text-center text-xs min-[950px]:hidden">Scroll or swipe up on the photo for the next look.</p>
            </>
          )}
        </div>

        <aside className="viewer-side">
          <div className="author-card">
            <Link to={`/u/${post.author.username}`} aria-label={`${post.author.username}'s profile`}>
              <Avatar name={post.author.username} src={post.author.avatarUrl} size={48} />
            </Link>
            <div className="who">
              <Link to={`/u/${post.author.username}`}>{post.author.username}</Link>
              <span className="muted text-sm">{timeAgo(post.createdAt)}</span>
            </div>
            {!isOwner && !isStaff && (
              <button type="button" className={'btn small' + (following ? ' ghost' : '')} onClick={follow}>
                {following ? 'Following' : 'Follow'}
              </button>
            )}
            <MeatballMenu items={postMenu} label="Post options" />
          </div>

          <h1 className="viewer-title">{post.title}</h1>
          {post.description && <p>{post.description}</p>}
          <div className="chips">{post.tags.map(t => <Link key={t} to={`/?tag=${t}`} className="chip">#{t}</Link>)}</div>

          <div className="action-bar">
            <button type="button" className={'act' + (post.liked ? ' on' : '')} onClick={likePost} disabled={isStaff}
              aria-pressed={post.liked} aria-label={`Like, ${post.likeCount} likes`}>
              <span className="act-ico"><Heart filled={post.liked} /></span><b>{post.likeCount}</b>
            </button>
            <button type="button" className="act" aria-label={`${post.commentCount} comments`}
              onClick={() => commentsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              <span className="act-ico"><Chat /></span><b>{post.commentCount}</b>
            </button>
            <button type="button" className={'act' + (showProducts ? ' on' : '')} onClick={() => setShowProducts(s => !s)}
              aria-expanded={showProducts} aria-label={`Products used, ${post.products.length}`}>
              <span className="act-ico"><Bag /></span><b>{post.products.length}</b>
            </button>
            
            {!isStaff && (user
              ? <SaveToCollection postId={post.id} />
              : <Link to="/login" className="act" aria-label="Log in to save"><span className="act-ico"><Bookmark /></span><b>Save</b></Link>)}
          </div>

          {showProducts && (
            <section className="products-panel" aria-label="Products used">
              <h3>Products used</h3>
              {post.products.length === 0 ? <p className="muted">The creator didn’t list any products.</p> : (
                <>
                  <ul className="plain">
                    {post.products.map(x => (
                      <li key={x.productId} className="row">
                        <span className="flex items-center gap-2">
                          <ProductImage src={x.product.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg !text-base" />
                          <Link to={`/products/${x.productId}`}>
                            {x.product.brand} {x.product.name}
                            {x.product.shade && <span className="muted"> ({x.product.shade})</span>}
                          </Link>
                        </span>
                        <span className="chip">{x.area}</span>
                        <span>{peso(x.product.price)}</span>
                      </li>
                    ))}
                  </ul>
                  <p><b>Estimated total: {peso(post.totalCost)}</b> <span className="muted">· prices last updated {shortDate(post.pricesUpdated)}. Real prices vary by store.</span></p>
                </>
              )}
            </section>
          )}

          <div className="comments-head" ref={commentsRef}>Comments ({post.commentCount})</div>

          {user && !isStaff ? (
            <form onSubmit={send} className="cmt-form">
              <div className="cmt-input">
                <input aria-label="Add a comment" maxLength={400} value={text} onChange={e => setText(e.target.value)}
                  placeholder="Add a comment…" required />
                <button className="btn small">Post</button>
              </div>
            </form>
            ) : isStaff ? <p className="muted mt-3">Staff accounts can browse and moderate, but not comment.</p> 
            : <p className="muted mt-3"><Link to="/login" className="link">Log in</Link> to comment.</p>}

          {top.length === 0 ? <p className="empty">No comments yet. Be the first.</p> : top.map(c => renderComment(c, null))}
        </aside>
      </article>

      {dialog?.kind === 'report' && (
        <ReportDialog targetType={dialog.targetType} targetId={dialog.targetId} label={dialog.label} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'confirm' && (
        <ConfirmDialog title={dialog.title} message={dialog.message} onClose={() => setDialog(null)}
          onConfirm={() => { const fn = dialog.fn; setDialog(null); fn(); }} />
      )}
    </>
  );
}