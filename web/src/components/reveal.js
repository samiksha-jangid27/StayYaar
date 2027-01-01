'use client';
import { useEffect, useRef } from 'react';
export default function Reveal({ children, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current,
      media = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches || element.getBoundingClientRect().top < window.innerHeight) return;
    element.dataset.reveal = 'waiting';
    const show = () => {
      element.dataset.reveal = 'visible';
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          show();
          observer.disconnect();
        }
      },
      { threshold: 0.08 },
    );
    const preference = () => {
      if (media.matches) {
        show();
        observer.disconnect();
      }
    };
    observer.observe(element);
    media.addEventListener('change', preference);
    return () => {
      observer.disconnect();
      media.removeEventListener('change', preference);
      delete element.dataset.reveal;
    };
  }, []);
  return (
    <div
      ref={ref}
      className={`reveal ${className}`}
      onFocusCapture={() => {
        if (ref.current) ref.current.dataset.reveal = 'visible';
      }}
    >
      {children}
    </div>
  );
}
