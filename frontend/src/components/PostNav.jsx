const arrow = (up) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <polyline points={up ? '18 15 12 9 6 15' : '6 9 12 15 18 9'} />
  </svg>
);

// Up and down buttons over the photo, to move between looks.
export default function PostNav({ prev, next, onPrev, onNext }) {
  if (!prev && !next) return null;
  return (
    <>
      <div className="post-nav">
        <button type="button" onClick={onPrev} disabled={!prev} aria-label="Previous look">{arrow(true)}</button>
        <button type="button" onClick={onNext} disabled={!next} aria-label="Next look">{arrow(false)}</button>
      </div>
      <p className="post-hint">Swipe the photo up or down for the next look.</p>
    </>
  );
}