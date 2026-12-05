import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';

const KEY = 'glossip:feed';

function readIds() {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.map(Number) : [];
  } catch { return []; }
}

export function rememberFeed(ids) {
  try { sessionStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* storage can be blocked */ }
}

export default function usePostSwipe(id, mediaRef, ready) {
  const nav = useNavigate();
  const current = Number(id);
  const [ids, setIds] = useState(readIds);
  const triedFallback = useRef(false);

  useEffect(() => {
    if (ids.includes(current) || triedFallback.current) return;
    triedFallback.current = true;
    api('/posts')
      .then(list => { const next = list.map(p => p.id); rememberFeed(next); setIds(next); })
      .catch(() => {});
  }, [current, ids]);

  const idx = ids.indexOf(current);
  const prev = idx > 0 ? ids[idx - 1] : null;
  const next = idx >= 0 && idx < ids.length - 1 ? ids[idx + 1] : null;

  const around = useRef({ prev, next });
  useEffect(() => { around.current = { prev, next }; });

  const goPrev = useCallback(() => { if (around.current.prev) nav(`/post/${around.current.prev}`); }, [nav]);
  const goNext = useCallback(() => { if (around.current.next) nav(`/post/${around.current.next}`); }, [nav]);

  useEffect(() => { window.scrollTo(0, 0); }, [current]);

  useEffect(() => {
    const el = mediaRef.current;
    if (!ready || !el) return;
    let sum = 0;
    let idle;
    let locked = false;
    let start = null;

    const step = (dir) => {
      const to = dir > 0 ? around.current.next : around.current.prev;
      if (!to || locked) return;
      locked = true;
      setTimeout(() => { locked = false; }, 800);
      nav(`/post/${to}`);
    };

    const onWheel = (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;          
      const dir = e.deltaY > 0 ? 1 : -1;
      if (!(dir > 0 ? around.current.next : around.current.prev)) return;   
      e.preventDefault();
      if (locked) return;
      sum += e.deltaY;
      clearTimeout(idle);
      idle = setTimeout(() => { sum = 0; }, 200);
      if (Math.abs(sum) > 90) { sum = 0; step(dir); }
    };
    const onStart = (e) => { start = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
    const onEnd = (e) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.x;
      const dy = e.changedTouches[0].clientY - start.y;
      start = null;
      if (Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.5) step(dy < 0 ? 1 : -1);  
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      clearTimeout(idle);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchend', onEnd);
    };
  }, [mediaRef, ready, nav]);

  return { prev, next, goPrev, goNext };
}