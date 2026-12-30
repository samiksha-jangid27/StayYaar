'use client';
import Image from 'next/image';
import { useState } from 'react';
export default function PropertyImage({ src, alt = '', ...props }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const failed = failedSrc === src;
  if (failed)
    return (
      <div className="photo-unavailable" role="img" aria-label="Photo unavailable">
        <p>Photo unavailable</p>
      </div>
    );
  const allowed = src?.startsWith('https://images.unsplash.com/') || src?.startsWith('/images/');
  if (!allowed)
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        width={800}
        height={600}
        onError={() => setFailedSrc(src)}
        {...props}
      />
    );
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="(max-width:600px) 100vw, (max-width:900px) 50vw, 33vw"
      onError={() => setFailedSrc(src)}
      {...props}
    />
  );
}
