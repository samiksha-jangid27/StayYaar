'use client';
import { useEffect } from 'react';
export default function InstallableApp() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Browsing remains usable if the browser disallows installation.
      });
  }, []);
  return null;
}
