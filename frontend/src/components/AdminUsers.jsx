import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api.js';
import Avatar from './Avatar.jsx';
import MeatballMenu from './MeatballMenu.jsx';
import ModerationDialog from './ModerationDialog.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useToast } from './Toast.jsx';

const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
const statusText = (u) =>
  u.status === 'suspended' && u.suspendedUntil
    ? `suspended until ${new Date(u.suspendedUntil).toLocaleDateString()}`
    : u.status;

export default function AdminUsers() {
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [dialog, setDialog] = useState(null);   // { kind: 'warn' | 'suspend' | 'ban' | 'restore', u }

  const load = useCallback(
    () => api('/admin/users').then(setUsers).catch(e => { toast(e.message, 'error'); setUsers([]); }),
    [toast]
  );
  useEffect(() => { load(); }, [load]);

  // called by the warn, suspend, and ban pop-ups; throws so the pop-up can show the error
  const send = async ({ reason, days: d }) => {
    const { kind, u } = dialog;
    if (kind === 'warn') {
      await api(`/admin/users/${u.id}/warn`, { method: 'POST', body: { reason } });
      toast(`Warning sent to @${u.username}.`);
    } else if (kind === 'suspend') {
      await api(`/admin/users/${u.id}/status`, { method: 'POST', body: { status: 'suspended', days: d, reason } });
      toast(`@${u.username} suspended for ${days(d)}.`);
    } else if (kind === 'ban') {
      await api(`/admin/users/${u.id}/status`, { method: 'POST', body: { status: 'banned', reason } });
      toast(`@${u.username} has been banned.`);
    }
    setDialog(null);
    await load();
  };

  const restore = async () => {
    const { u } = dialog;
    setDialog(null);
    try {
      await api(`/admin/users/${u.id}/status`, { method: 'POST', body: { status: 'active', reason: 'Restored by staff' } });
      toast(`@${u.username} has been restored.`);
      await load();
    } catch (e) { toast(e.message, 'error'); }
  };

  const menuFor = (u) => {
    if (u.role === 'admin') return [];
    const items = [];
    if (u.status !== 'banned') items.push({ label: 'Warn', onClick: () => setDialog({ kind: 'warn', u }) });
    if (u.status === 'active') items.push({ label: 'Suspend', onClick: () => setDialog({ kind: 'suspend', u }) });
    if (u.status !== 'banned') items.push({ label: 'Ban', danger: true, onClick: () => setDialog({ kind: 'ban', u }) });
    if (u.status !== 'active') items.push({ label: 'Restore', onClick: () => setDialog({ kind: 'restore', u }) });
    return items;
  };

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (users || []).filter(u =>
      (status === 'all' || u.status === status) &&
      (!needle || `${u.username} ${u.email}`.toLowerCase().includes(needle))
    );
  }, [users, q, status]);

  return (
    <section className="panel">
      <h3>Users</h3>
      <input aria-label="Search users" placeholder="Search by username or email" value={q} onChange={e => setQ(e.target.value)} />
      <div className="chips" role="group" aria-label="Filter by status">
        {['all', 'active', 'suspended', 'banned'].map(s => (
          <button key={s} type="button" className={'chip' + (status === s ? ' on' : '')} onClick={() => setStatus(s)}>
            {s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      {users === null ? <p className="muted">Loading…</p> : shown.length === 0 ? (
        <p className="empty">No users match that.</p>
      ) : (
        <ul className="plain">
          {shown.map(u => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 border-b border-pink-100 py-3 last:border-0">
              <Avatar name={u.username} size={40} />
              <div className="min-w-0 flex-1">
                <b>@{u.username}</b> <span className="chip">{u.role}</span>
                <span className="muted block truncate text-sm">{u.email}</span>
              </div>
              <span className={'chip' + (u.status === 'active' ? '' : ' on')}>{statusText(u)}</span>
              <MeatballMenu label={`Actions for @${u.username}`} items={menuFor(u)} />
            </li>
          ))}
        </ul>
      )}

      {['warn', 'suspend', 'ban'].includes(dialog?.kind) && (
        <ModerationDialog kind={dialog.kind} user={dialog.u} onSubmit={send} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'restore' && (
        <ConfirmDialog
          title="Restore this user?"
          message={`@${dialog.u.username} will be able to post, comment, and log in again.`}
          confirmLabel="Restore"
          onClose={() => setDialog(null)}
          onConfirm={restore}
        />
      )}
    </section>
  );
}