import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';
const WIDTH = { sm: '24rem', md: '30rem' };

// Centered pop-up. Esc or a click outside closes it, and Tab stays inside it.
export default function Modal({ title, onClose, children, size = 'md', center = false }) {
  const box = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    const opener = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape') { closeRef.current(); return; }
      if (e.key !== 'Tab') return;
      const items = box.current ? [...box.current.querySelectorAll(FOCUSABLE)] : [];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    if (!box.current?.contains(document.activeElement)) box.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      opener?.focus?.();
    };
  }, []);

  return createPortal(
    <div
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', padding: '1rem',
        overflowY: 'auto', background: 'rgba(62,76,90,.45)',
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={title} ref={box} tabIndex={-1} className="modal-box"
        style={{
          margin: 'auto', width: '100%', maxWidth: WIDTH[size] || WIDTH.md, outline: 'none', overflow: 'hidden',
          background: '#fff', border: '2px solid #F6B8C8', borderRadius: 26,
          boxShadow: '0 20px 50px rgba(184,53,86,.3)',
        }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem',
          padding: '.8rem 1.2rem', background: 'linear-gradient(90deg,#F6B8C8,#BFE0EE)',
        }}>
          {center && <span aria-hidden="true" style={{ width: '2rem', flexShrink: 0 }} />}
          <h2 style={{
            margin: 0, fontSize: '1.1rem', color: '#3A2E3C',
            flex: center ? 1 : undefined, textAlign: center ? 'center' : 'left',
          }}>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div style={{ padding: '1rem 1.2rem 1.2rem' }}>{children}</div>
      </div>
    </div>,
    document.body
  );
}