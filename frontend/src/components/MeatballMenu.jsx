import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Dots } from './Icons.jsx';

// items: [{ label, onClick, danger? }]. Renders nothing when there are no items.
export default function MeatballMenu({ items, label = 'More options' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, right: 8 });
  const btn = useRef(null);
  const menu = useRef(null);

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    setPos({ top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) });
  }, []);

  useLayoutEffect(() => { if (open) place(); }, [open, place]);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector('button')?.focus();
    const onDown = (e) => {
      if (btn.current?.contains(e.target) || menu.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    const close = () => setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  if (!items.length) return null;

  return (
    <>
      <button type="button" ref={btn} className="icon-btn" aria-haspopup="menu" aria-expanded={open}
        aria-label={label} onClick={() => setOpen(o => !o)}>
        <Dots />
      </button>

      {open && createPortal(
        <ul ref={menu} role="menu" style={{
          position: 'fixed', top: pos.top, right: pos.right, zIndex: 1500, minWidth: '11rem',
          margin: 0, padding: '.35rem', listStyle: 'none', background: '#fff',
          border: '2px solid #F6B8C8', borderRadius: 16, boxShadow: '0 10px 24px rgba(233,141,166,.35)',
        }}>
          {items.map(it => (
            <li key={it.label} role="none">
              <button type="button" role="menuitem" className="menu-item"
                onClick={() => { setOpen(false); it.onClick(); }}
                style={{
                  width: '100%', textAlign: 'left', border: 0, borderRadius: 10, background: 'none',
                  padding: '.5rem .7rem', fontFamily: 'inherit', fontWeight: 700, fontSize: '.92rem',
                  cursor: 'pointer', color: it.danger ? '#B83556' : '#3E4C5A',
                }}>
                {it.label}
              </button>
            </li>
          ))}
        </ul>,
        document.body
      )}
    </>
  );
}