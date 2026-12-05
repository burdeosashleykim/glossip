import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { NOTIFICATIONS_CHANGED } from '../utils/notifyEvents.js';
import Avatar from './Avatar.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useToast } from './Toast.jsx';

// Small line icons (Feather-style paths)
const PATHS = {
  home: <path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />,
  bag: <><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></>,
  plus: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>,
  sliders: <><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>,
  kit: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a4 4 0 0 1 8 0v2" /></>,
  flag: <><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" /></>,
  bookmark: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />,
};

function Icon({ name }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);
  const [confirmOut, setConfirmOut] = useState(false);

  const isStaff = !!user && ['admin', 'moderator'].includes(user.role);

  const loadUnread = useCallback(() => {
    if (!user || isStaff) return Promise.resolve();
    return api('/notifications/unread-count').then(d => setUnread(d.count)).catch(() => {});
  }, [user, isStaff]);

  // refresh on a timer, when a notification is read, and when you come back to the tab
  useEffect(() => {
    if (!user || isStaff) { setUnread(0); return; }
    loadUnread();
    const timer = setInterval(loadUnread, 20000);
    window.addEventListener(NOTIFICATIONS_CHANGED, loadUnread);
    window.addEventListener('focus', loadUnread);
    return () => {
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED, loadUnread);
      window.removeEventListener('focus', loadUnread);
    };
  }, [user, isStaff, loadUnread]);

  // and every time you move to another page
  useEffect(() => { loadUnread(); }, [pathname, loadUnread]);

  const doLogout = () => {
    setConfirmOut(false);
    logout();
    nav('/');
    toast('You’ve been logged out. See you soon!');
  };

  return (
    <>
      <aside className="side">
        <Link to="/" className="brand" aria-label="Glossip home">
          <span className="brand-name">Gloss<span>ip</span></span>
        </Link>

        <nav className="side-nav" aria-label="Main">
          <NavLink to="/" end className="side-link"><Icon name="home" />Looks</NavLink>
          <NavLink to="/products" className="side-link"><Icon name="bag" />Products &amp; dupes</NavLink>

          {user && !isStaff && (
            <>
              <NavLink to="/new" className="side-link"><Icon name="plus" />Post a look</NavLink>
              <NavLink to="/notifications" className="side-link">
                <Icon name="bell" />Notifications
                {unread > 0 && <span className="badge" aria-label={`${unread} unread`}>{unread > 99 ? '99+' : unread}</span>}
              </NavLink>

              <div className="side-divider" />
              <div className="side-label">My space</div>
              <NavLink to="/collections" className="side-link"><Icon name="bookmark" />Collections</NavLink>
              <NavLink to="/kit" className="side-link"><Icon name="kit" />My Kit</NavLink>
              <NavLink to="/appeals" className="side-link"><Icon name="flag" />Appeals</NavLink>
              <NavLink to="/profile" className="side-link">
                <Avatar name={user.username} src={user.avatarUrl} size={24} />@{user.username}
              </NavLink>
            </>
          )}

          {isStaff && (
            <>
              <div className="side-divider" />
              <div className="side-label">Management</div>
              <NavLink to="/admin" className="side-link"><Icon name="sliders" />Dashboard</NavLink>
            </>
          )}
        </nav>

        <div className="side-foot">
          {isStaff && (
            <p className="muted !m-0 hidden text-xs min-[900px]:block">
              Signed in as <b>@{user.username}</b> ({user.role})
            </p>
          )}
          {user ? (
            <button type="button" className="side-link" onClick={() => setConfirmOut(true)}>
              <Icon name="logout" />Log out
            </button>
          ) : (
            <>
              <Link to="/login" className="btn ghost small">Log in</Link>
              <Link to="/register" className="btn small">Sign up</Link>
            </>
          )}
        </div>
      </aside>

      {confirmOut && (
        <ConfirmDialog
          title="Log out?"
          message="Are you sure you want to log out?"
          confirmLabel="Log out"
          onClose={() => setConfirmOut(false)}
          onConfirm={doLogout}
        />
      )}
    </>
  );
}