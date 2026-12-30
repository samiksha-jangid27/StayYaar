'use client';
import Image from 'next/image';
import { useState } from 'react';
export default function PropertyImage({ src, alt = '', ...props }) {
  const [failed, setFailed] = useState(false);
  const allowed = src?.startsWith('https://images.unsplash.com/') || src?.startsWith('/images/');
  if (!allowed && !failed)
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        width={800}
        height={600}
        onError={() => setFailed(true)}
        {...props}
      />
    );
  return (
    <Image
      src={failed ? '/images/open-door.webp' : src}
      alt={alt}
      fill
      sizes="(max-width:600px) 100vw, (max-width:900px) 50vw, 33vw"
      onError={() => setFailed(true)}
      {...props}
    />
  );
}
