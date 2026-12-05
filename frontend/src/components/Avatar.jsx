import { useState } from 'react';

// Round avatar: the user's picture, or the first letter of their username.
export default function Avatar({ name, src, size = 40 }) {
  const [badSrc, setBadSrc] = useState(null);
  const box = { width: size, height: size, fontSize: size * 0.42 };

  if (src && badSrc !== src) {
    return (
      <img className="avatar" src={src} alt="" onError={() => setBadSrc(src)}
        style={{ ...box, display: 'inline-block', objectFit: 'cover' }} />
    );
  }
  return <span className="avatar" aria-hidden="true" style={box}>{(name || '?').charAt(0).toUpperCase()}</span>;
}