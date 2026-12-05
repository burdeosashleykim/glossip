import { useEffect, useRef, useState } from 'react';

const FRAME_W = 260;  
const FRAME_H = 325;
const OUT_W = 800;     
const OUT_H = 1000;

export default function PhotoCropper({ file, onCancel, onDone }) {
  const [img, setImg] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [err, setErr] = useState('');
  const drag = useRef(null);

  useEffect(() => {
    let stale = false;
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { if (!stale) { setImg(im); setErr(''); } };
    im.onerror = () => { if (!stale) setErr('We couldn’t read that photo. Try a different one.'); };
    im.src = url;
    return () => { stale = true; URL.revokeObjectURL(url); };
  }, [file]);

  const nw = img?.naturalWidth || 1;
  const nh = img?.naturalHeight || 1;
  const minScale = Math.max(FRAME_W / nw, FRAME_H / nh);   
  const scale = minScale * zoom;
  const w = nw * scale;
  const h = nh * scale;

  const clamp = (o, s = scale) => {
    const mx = Math.max(0, (nw * s - FRAME_W) / 2);
    const my = Math.max(0, (nh * s - FRAME_H) / 2);
    return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
  };

  const changeZoom = (z) => {
    const value = Math.min(3, Math.max(1, Number(z)));
    setZoom(value);
    setOff(o => clamp(o, minScale * value));
  };

  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y };
    setDragging(true);
  };
  const move = (e) => {
    if (!drag.current) return;
    setOff(clamp({ x: drag.current.ox + e.clientX - drag.current.x, y: drag.current.oy + e.clientY - drag.current.y }));
  };
  const up = () => { drag.current = null; setDragging(false); };

  const onKey = (e) => {
    const step = 12;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    setOff(o => clamp({ x: o.x + d[0], y: o.y + d[1] }));
  };

  const left = FRAME_W / 2 - w / 2 + off.x;
  const top = FRAME_H / 2 - h / 2 + off.y;

  const save = () => {
    const canvas = document.createElement('canvas');
    canvas.width = OUT_W;
    canvas.height = OUT_H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, OUT_W, OUT_H);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -left / scale, -top / scale, FRAME_W / scale, FRAME_H / scale, 0, 0, OUT_W, OUT_H);
    canvas.toBlob(blob => {
      if (!blob) return setErr('Something went wrong saving the photo. Try again.');
      onDone(new File([blob], 'product.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.9);
  };

  return (
    <div className="text-center">
      <p className="muted !mt-0">Drag the photo to move it, and use the slider to zoom.</p>

      {err ? <p className="field-error" role="alert">{err}</p> : !img ? <p className="muted">Loading photo…</p> : (
        <>
          <div
            tabIndex={0}
            role="group"
            aria-label="Photo position. Use the arrow keys to move the photo."
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            onKeyDown={onKey}
            style={{
              position: 'relative', width: FRAME_W, height: FRAME_H, maxWidth: '100%', margin: '0 auto', overflow: 'hidden',
              borderRadius: 18, border: '4px solid #F6B8C8', background: '#FFEEF3',
              touchAction: 'none', userSelect: 'none', cursor: dragging ? 'grabbing' : 'grab',
              boxShadow: '0 8px 24px rgba(233,141,166,.3)',
            }}
          >
            <img src={img.src} alt="" draggable={false}
              style={{ position: 'absolute', left, top, width: w, height: h, maxWidth: 'none', pointerEvents: 'none', userSelect: 'none' }} />
          </div>

          <div className="mx-auto mt-4 flex max-w-xs items-center justify-center gap-3">
            <button type="button" className="icon-btn" onClick={() => changeZoom(zoom - 0.2)} aria-label="Zoom out">−</button>
            <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={e => changeZoom(e.target.value)}
              aria-label="Zoom"
              style={{ padding: 0, border: 0, boxShadow: 'none', accentColor: '#B83556', background: 'none' }} />
            <button type="button" className="icon-btn" onClick={() => changeZoom(zoom + 0.2)} aria-label="Zoom in">+</button>
          </div>
          <p className="field-hint">The photo is saved at {OUT_W} × {OUT_H}.</p>
        </>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {img && !err && <button type="button" className="btn small" onClick={save}>Use this photo</button>}
        {img && !err && <button type="button" className="link" onClick={() => { setZoom(1); setOff({ x: 0, y: 0 }); }}>Reset</button>}
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}