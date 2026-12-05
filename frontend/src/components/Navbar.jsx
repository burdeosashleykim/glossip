import { useCallback, useEffect, useRef, useState } from 'react';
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
  menu: <><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></>,
  close: <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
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
  const [open, setOpen] = useState(false);          // the menu drawer on phones
  const menuBtn = useRef(null);
  const closeBtn = useRef(null);

  const isStaff = !!user && ['admin', 'moderator'].includes(user.role);

const lastLoad = useRef(0);

const loadUnread = useCallback(() => {
  if (!user || isStaff) return Promise.resolve();
  const now = Date.now();
  if (now - lastLoad.current < 5000) return Promise.resolve();   // skip if checked in the last 5 seconds
  lastLoad.current = now;
  return api('/notifications/unread-count').then(d => setUnread(d.count)).catch(() => {});
}, [user, isStaff]);

useEffect(() => {
  if (!user || isStaff) { setUnread(0); return; }
  loadUnread();
  const timer = setInterval(loadUnread, 60000);
  const onChanged = () => { lastLoad.current = 0; loadUnread(); };   
  window.addEventListener(NOTIFICATIONS_CHANGED, onChanged);
  window.addEventListener('focus', loadUnread);
  return () => {
    clearInterval(timer);
    window.removeEventListener(NOTIFICATIONS_CHANGED, onChanged);
    window.removeEventListener('focus', loadUnread);
  };
}, [user, isStaff, loadUnread]);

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

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const button = menuBtn.current;
    const wide = window.matchMedia('(min-width: 900px)');
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onWide = () => { if (wide.matches) setOpen(false); };
    document.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    document.body.style.overflow = 'hidden';
    closeBtn.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
      document.body.style.overflow = '';
      button?.focus();
    };
  }, [open]);

  const doLogout = () => {
    setConfirmOut(false);
    logout();
    nav('/');
    toast('You’ve been logged out. See you soon!');
  };

  return (
    <>
      {/* phones: top bar with the menu button */}
      <header className="topbar">
        <button type="button" ref={menuBtn} className="menu-btn" onClick={() => setOpen(true)}
          aria-label={unread > 0 ? `Open menu, ${unread} unread notifications` : 'Open menu'}
          aria-expanded={open} aria-controls="side-drawer">
          <Icon name="menu" />
          {unread > 0 && <span className="menu-dot" aria-hidden="true" />}
        </button>
        <Link to="/" className="brand" aria-label="Glossip home">
          <span className="brand-name">Gloss<span>ip</span></span>
        </Link>
      </header>

      {open && <div className="side-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />}

      {/* desktop: the sidebar. phones: the same menu as a drawer */}
      <aside id="side-drawer" className={'side' + (open ? ' open' : '')} aria-label="Menu">
        <div className="side-head">
          <Link to="/" className="brand" aria-label="Glossip home">
            <span className="brand-name">Gloss<span>ip</span></span>
          </Link>
          <button type="button" ref={closeBtn} className="side-close" onClick={() => setOpen(false)} aria-label="Close menu">
            <Icon name="close" />
          </button>
        </div>

        <nav className="side-nav" aria-label="Main" onClick={(e) => { if (e.target.closest('a')) setOpen(false); }}>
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
            <p className="muted !m-0 text-xs">Signed in as <b>@{user.username}</b> ({user.role})</p>
          )}
          {user ? (
            <button type="button" className="side-link" onClick={() => { setOpen(false); setConfirmOut(true); }}>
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