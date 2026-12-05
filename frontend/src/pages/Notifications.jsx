import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { notificationsChanged } from '../utils/notifyEvents.js';
import { useToast } from '../components/Toast.jsx';

// Builds the sentence, using the grouped count ("testuser2 and 1 other ...").
function message(n) {
  const name = n.actor || 'Someone';
  const who = n.count > 1 ? `${name} and ${n.count - 1} other${n.count > 2 ? 's' : ''}` : name;
  switch (n.type) {
    case 'comment': return `${who} left a comment on your look.`;
    case 'tip': return `${who} left a comment on your look.`;
    case 'helpful': return `${who} marked your comment as helpful.`;
    case 'dupe_vote': return `${who} voted on your dupe.`;
    default: return 'You have a new notification.';
  }
}

export default function Notifications() {
  const nav = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(
    () => api('/notifications').then(setItems).catch(e => setErr(e.message)),
    []
  );
  useEffect(() => { load(); }, [load]);

  // reading one notification lowers the sidebar count by one, right away
  const open = async (n) => {
    if (!n.read) {
      try {
        await api(`/notifications/${n.id}/read`, { method: 'POST' });
        setItems(list => list.map(x => (x.id === n.id ? { ...x, read: true } : x)));
        notificationsChanged();
      } catch { /* still open it */ }
    }
    nav(n.postId ? `/post/${n.postId}` : '/products');
  };

  const readAll = async () => {
    try {
      await api('/notifications/read-all', { method: 'POST' });
      setItems(list => list.map(x => ({ ...x, read: true })));
      notificationsChanged();
      toast('All notifications marked as read.');
    } catch (e) { toast(e.message, 'error'); }
  };

  if (err) return <p className="error">{err}</p>;
  if (!items) return <p className="muted">Loading…</p>;

  return (
    <section className="window mx-auto max-w-2xl">
      <div className="window-title">NOTIFICATIONS.EXE</div>
      <div className="window-body">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="!mb-0">Notifications</h2>
          {items.some(n => !n.read) && (
            <button type="button" onClick={readAll} className="link text-sm">Mark all as read</button>
          )}
        </div>

        {items.length === 0 ? (
          <p className="empty">Nothing yet. When someone comments on your look, you’ll see it here.</p>
        ) : (
          <ul className="plain divide-y divide-pink-100">
            {items.map(n => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={'flex w-full items-start gap-3 rounded-xl p-3 text-left hover:bg-pink-50 ' + (n.read ? '' : 'bg-pink-50/70')}
                >
                  {!n.read && <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-maroon" aria-label="Unread" />}
                  <span className="flex-1">
                    <span className="block">{message(n)}</span>
                    <span className="text-xs text-ink-soft">{new Date(n.createdAt).toLocaleString()}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-4 text-sm"><Link to="/" className="link">Back to looks</Link></p>
      </div>
    </section>
  );
}