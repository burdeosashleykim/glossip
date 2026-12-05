import { useRef, useState } from 'react';
import { Chevron } from './Icons.jsx';

export default function Carousel({ images, alt }) {
  const [i, setI] = useState(0);
  const startX = useRef(null);
  const n = images.length;
  const go = (d) => setI(x => Math.min(n - 1, Math.max(0, x + d)));

  const onKey = (e) => {
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  };
  const onTouchStart = (e) => { startX.current = e.touches[0].clientX; };
  const onTouchEnd = (e) => {
    if (startX.current === null) return;
    const dx = e.changedTouches[0].clientX - startX.current;
    startX.current = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  };

  return (
    <div className="carousel" role="group" aria-roledescription="carousel"
      aria-label={`${alt}, ${n} photo${n > 1 ? 's' : ''}`}
      tabIndex={n > 1 ? 0 : undefined} onKeyDown={onKey}
      onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className="carousel-track" style={{ transform: `translateX(-${i * 100}%)` }}>
        {images.map((src, k) => (
          <div key={src} className="carousel-slide" aria-hidden={k !== i}>
            <img src={src} alt={`${alt} (photo ${k + 1} of ${n})`} draggable="false" />
          </div>
        ))}
      </div>

      {n > 1 && (
        <>
          {i > 0 && <button type="button" className="car-btn prev" onClick={() => go(-1)} aria-label="Previous photo"><Chevron dir="left" /></button>}
          {i < n - 1 && <button type="button" className="car-btn next" onClick={() => go(1)} aria-label="Next photo"><Chevron dir="right" /></button>}
          <span className="car-count" aria-hidden="true">{i + 1}/{n}</span>
          <div className="car-dots">
            {images.map((_, k) => (
              <button key={k} type="button" className={'car-dot' + (k === i ? ' on' : '')}
                onClick={() => setI(k)} aria-label={`Go to photo ${k + 1}`} aria-current={k === i} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}