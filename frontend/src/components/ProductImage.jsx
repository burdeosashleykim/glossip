import { useState } from 'react';

export default function ProductImage({ src, alt = '', className = '' }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }

  const letter = (alt.trim().charAt(0) || '✿').toUpperCase();
  return (
    <div
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={`${className} flex items-center justify-center text-3xl font-extrabold text-maroon`}
      style={{ background: 'linear-gradient(135deg, #FBC9D6, #BFE0EE)', fontFamily: 'var(--display)' }}
    >
      {letter}
    </div>
  );
}