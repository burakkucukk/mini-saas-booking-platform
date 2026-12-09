import { useEffect, useState } from 'react';

/** Cover photo that renders `fallback` when there is no URL or the image fails to load. */
export default function CoverImage({ src, alt = '', className = '', fallback, loading }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) return fallback;
  return <img src={src} alt={alt} loading={loading} onError={() => setFailed(true)} className={className} />;
}
