import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const ToastContext = createContext(() => {});
// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setToasts(t => t.filter(x => x.id !== id)), []);
  const toast = useCallback((message, kind = 'ok') => {
    const id = nextId.current++;
    setToasts(t => [...t.slice(-2), { id, message, kind }]);
    setTimeout(() => dismiss(id), kind === 'error' ? 5000 : 3000);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {createPortal(
        <div aria-live="polite" style={{
          position: 'fixed', left: 0, right: 0, bottom: '1.25rem', zIndex: 2000,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.5rem',
          padding: '0 1rem', pointerEvents: 'none',
        }}>
          {toasts.map(t => {
            const bad = t.kind === 'error';
            return (
              <div key={t.id} role={bad ? 'alert' : 'status'} style={{
                pointerEvents: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center',
                gap: '.7rem', maxWidth: 'min(92vw, 28rem)', padding: '.65rem 1.1rem', borderRadius: 999,
                fontWeight: 700, background: bad ? '#FFF1F4' : '#fff',
                border: `2px solid ${bad ? '#B83556' : '#F6B8C8'}`, boxShadow: '0 10px 28px rgba(184,53,86,.3)',
              }}>
                <span aria-hidden="true" style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  width: '1.5rem', height: '1.5rem', borderRadius: '50%', background: '#B83556', color: '#fff', fontSize: '.8rem',
                }}>{bad ? '!' : '✓'}</span>
                <span style={{ textAlign: 'center' }}>{t.message}</span>
                <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss message"
                  style={{ border: 0, background: 'none', fontSize: '1.2rem', lineHeight: 1, color: '#5E7384', cursor: 'pointer' }}>×</button>
              </div>
            );
          })}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}