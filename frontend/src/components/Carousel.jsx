import { useEffect, useRef, useState } from 'react';
import { Chevron } from './Icons.jsx';

export default function Carousel({ images, alt }) {
  const [i, setI] = useState(0);
  const start = useRef(null);
  const n = images.length;
  const at = Math.min(i, n - 1);
  const go = (d) => setI(x => Math.min(n - 1, Math.max(0, x + d)));

  // a different look always starts on its first photo
  const first = images[0];
  useEffect(() => { setI(0); }, [first]);

  const onKey = (e) => {
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  };
  const onTouchStart = (e) => { start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e) => {
    if (!start.current) return;
    const dx = e.changedTouches[0].clientX - start.current.x;
    const dy = e.changedTouches[0].clientY - start.current.y;
    start.current = null;
    // only a mostly sideways swipe changes the photo
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  return (
    <div className="carousel" role="group" aria-roledescription="carousel"
      aria-label={`${alt}, ${n} photo${n > 1 ? 's' : ''}`}
      tabIndex={n > 1 ? 0 : undefined} onKeyDown={onKey}
      onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="carousel-track" style={{ transform: `translateX(-${at * 100}%)` }}>
        {images.map((src, k) => (
          <div key={src} className="carousel-slide" aria-hidden={k !== at}>
            <img src={src} alt={`${alt} (photo ${k + 1} of ${n})`} draggable="false" />
          </div>
        ))}
      </div>

      {n > 1 && (
        <>
          {at > 0 && <button type="button" className="car-btn prev" onClick={() => go(-1)} aria-label="Previous photo"><Chevron dir="left" /></button>}
          {at < n - 1 && <button type="button" className="car-btn next" onClick={() => go(1)} aria-label="Next photo"><Chevron dir="right" /></button>}
          <span className="car-count" aria-hidden="true">{at + 1}/{n}</span>
          <div className="car-dots">
            {images.map((_, k) => (
              <button key={k} type="button" className={'car-dot' + (k === at ? ' on' : '')}
                onClick={() => setI(k)} aria-label={`Go to photo ${k + 1}`} aria-current={k === at} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}