import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { peso } from '../utils/format.js';
import AdminCatalog from '../components/AdminCatalog.jsx';
import AdminUsers from '../components/AdminUsers.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { useToast } from '../components/Toast.jsx';

const GROUPS = ['Occasion', 'Style', 'Finish', 'Difficulty'];

function TagRow({ tag, others, run }) {
  const [group, setGroup] = useState('Style');
  const [into, setInto] = useState('');
  return (
    <div className="row">
      <span><b>#{tag.name}</b> <span className="muted">used {tag.uses}×</span></span>
      <select aria-label="Group" value={group} onChange={e => setGroup(e.target.value)} className="!w-auto">
        {GROUPS.map(g => <option key={g}>{g}</option>)}
      </select>
      <button type="button" className="btn small" onClick={run(() => api(`/admin/tags/${tag.id}/promote`, { method: 'POST', body: { group } }), 'Tag promoted.')}>Promote</button>
      <select aria-label="Merge into" value={into} onChange={e => setInto(e.target.value)} className="!w-auto">
        <option value="">Merge into…</option>
        {others.filter(o => o.id !== tag.id).map(o => <option key={o.id} value={o.id}>#{o.name}</option>)}
      </select>
      <button type="button" className="btn ghost small" disabled={!into}
        onClick={run(() => api(`/admin/tags/${tag.id}/merge`, { method: 'POST', body: { intoId: Number(into) } }), 'Tags merged.')}>Merge</button>
    </div>
  );
}

export default function Admin() {
  const toast = useToast();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [reports, setReports] = useState([]);
  const [pending, setPending] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [tags, setTags] = useState([]);
  const [confirm, setConfirm] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const [s, r, p, a, t] = await Promise.all([
      api('/admin/stats'), api('/admin/reports'), api('/admin/products/pending'),
      api('/admin/appeals'), api('/admin/tags'),
    ]);
    setStats(s); setReports(r); setPending(p); setAppeals(a); setTags(t);
  }, []);
  useEffect(() => { load().catch(e => setErr(e.message)); }, [load]);

  const run = (fn, ok = 'Done.') => async () => {
    try { await fn(); await load(); toast(ok); }
    catch (e) { toast(e.message, 'error'); }
  };

  if (err) return <p className="error">{err}</p>;
  if (!stats) return <p className="muted">Loading…</p>;

  const custom = tags.filter(t => !t.premade);
  const tabBtn = (v, label, n) => (
    <button type="button" role="tab" aria-selected={tab === v} className={'tab' + (tab === v ? ' on' : '')} onClick={() => setTab(v)}>
      {label}{n ? ` (${n})` : ''}
    </button>
  );

  return (
    <>
      <h1>Admin dashboard</h1>
      <p className="muted">Manage users, reports, products, tags, and appeals.</p>

      <div className="tabs mt-4" role="tablist" aria-label="Admin sections">
        {tabBtn('overview', 'Overview')}
        {tabBtn('reports', 'Reports', reports.length)}
        {tabBtn('products', 'Products', pending.length)}
        {tabBtn('users', 'Users')}
        {tabBtn('appeals', 'Appeals', appeals.length)}
        {tabBtn('tags', 'Tags', custom.length)}
        {tabBtn('catalog', 'Catalog')}
      </div>

      {tab === 'overview' && (
        <>
          <div className="stats">
            {[['Users', stats.users], ['Looks', stats.posts], ['Comments', stats.comments], ['Dupes', stats.dupes],
              ['Open reports', stats.openReports], ['Pending products', stats.pendingProducts], ['Open appeals', stats.openAppeals]].map(([l, v]) => (
              <div key={l} className="panel stat"><b>{v}</b><span className="muted">{l}</span></div>
            ))}
          </div>
          <div className="soft-pink mt-4"><b>Top tags:</b> {stats.topTags.join(' · ') || 'none yet'}</div>
        </>
      )}

      {tab === 'reports' && (
        <section className="panel">
          <h3>Moderation queue</h3>
          {reports.length === 0 && <p className="empty">No open reports.</p>}
          {reports.map(r => (
            <div key={r.id} className="comment">
              <div className="row"><span className="chip">{r.targetType}</span>{r.hidden && <span className="chip on">hidden</span>}
                {r.link
                  ? <Link to={r.link} target="_blank" rel="noopener noreferrer" className="link font-bold" title="Open to review (new tab)">{r.preview}</Link>
                  : <b>{r.preview}</b>}
              </div>
              <p className="muted">Reason: {r.reason}</p>
              <div className="actions">
                <button type="button" className="btn small" onClick={run(() => api('/admin/reports/' + r.id, { method: 'POST', body: { action: 'hide' } }), 'Content hidden.')}>Hide</button>
                <button type="button" className="btn ghost small" onClick={run(() => api('/admin/reports/' + r.id, { method: 'POST', body: { action: 'dismiss' } }), 'Report dismissed.')}>Dismiss and restore</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === 'products' && (
        <section className="panel">
          <h3>Product requests</h3>
          {pending.length === 0 && <p className="empty">No pending requests.</p>}
          {pending.map(p => (
            <div key={p.id} className="row">
              <span>{p.brand} {p.name}{p.shade ? ` (${p.shade})` : ''} · {p.category} · {peso(p.price)}</span>
              <button type="button" className="btn small" onClick={run(() => api('/admin/products/' + p.id, { method: 'POST', body: { action: 'approve' } }), 'Product approved.')}>Approve</button>
              <button type="button" className="link danger" onClick={() => setConfirm({
                title: 'Reject this product?',
                message: `“${p.brand} ${p.name}” will be removed from the requests.`,
                label: 'Reject',
                fn: run(() => api('/admin/products/' + p.id, { method: 'POST', body: { action: 'reject' } }), 'Product rejected.'),
              })}>Reject</button>
            </div>
          ))}
        </section>
      )}

      {tab === 'users' && <AdminUsers />}

      {tab === 'appeals' && (
        <section className="panel">
          <h3>Appeals</h3>
          {appeals.length === 0 && <p className="empty">No open appeals.</p>}
          {appeals.map(a => (
            <div key={a.id} className="comment">
              <div className="row"><b>@{a.username}</b><span className="chip">{a.targetType}</span><span className="muted">{new Date(a.createdAt).toLocaleDateString()}</span></div>
              <p>{a.message}</p>
              <div className="actions">
                <button type="button" className="btn small" onClick={run(() => api('/admin/appeals/' + a.id, { method: 'POST', body: { action: 'approve' } }), 'Appeal approved.')}>Approve</button>
                <button type="button" className="btn ghost small" onClick={run(() => api('/admin/appeals/' + a.id, { method: 'POST', body: { action: 'reject' } }), 'Appeal rejected.')}>Reject</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === 'tags' && (
        <section className="panel">
          <h3>Custom tags</h3>
          <p className="muted">Promote popular tags to ready-made ones, or merge duplicates into one tag.</p>
          {custom.length === 0 && <p className="empty">No custom tags yet.</p>}
          {custom.map(t => <TagRow key={t.id} tag={t} others={tags} run={run} />)}
        </section>
      )}

      {tab === 'catalog' && <AdminCatalog />}

      {confirm && (
        <ConfirmDialog title={confirm.title} message={confirm.message} confirmLabel={confirm.label}
          onClose={() => setConfirm(null)}
          onConfirm={() => { const fn = confirm.fn; setConfirm(null); fn(); }} />
      )}
    </>
  );
}