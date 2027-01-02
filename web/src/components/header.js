'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DoorOpen, Heart, Menu, X } from 'lucide-react';
import { useState, useRef } from 'react';
import { useStay } from './providers';
export default function Header() {
  const { user, compare } = useStay(),
    path = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef(null);
  const nav = [
    ['/explore', 'Find a stay'],
    ['/how-it-works', 'How it works'],
    ['/compare', `Compare${compare.length ? ` (${compare.length})` : ''}`],
  ];
  return (
    <header
      className={`site-header ${path === '/' ? 'header-immersive' : ''}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <Link href="/" className="brand" aria-label="StayYaar home">
        <span className="brand-mark">
          <DoorOpen size={23} />
        </span>
        StayYaar
      </Link>
      <button
        ref={menuButton}
        className="icon-button mobile-menu"
        onClick={() => setOpen(!open)}
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls="site-navigation"
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav id="site-navigation" className={open ? 'nav open' : 'nav'} aria-label="Main navigation">
        {nav.map(([url, label]) => (
          <Link
            key={url}
            href={url}
            onClick={() => setOpen(false)}
            aria-current={path === url ? 'page' : undefined}
          >
            {label}
          </Link>
        ))}
        <Link href="/saved" onClick={() => setOpen(false)} className="saved-nav">
          <Heart size={17} /> Saved
        </Link>
        {user ? (
          <>
            <Link href="/inquiries" onClick={() => setOpen(false)}>
              Enquiries
            </Link>
            <Link href="/account" onClick={() => setOpen(false)} className="button small outline">
              My account
            </Link>
          </>
        ) : (
          <Link href="/login" onClick={() => setOpen(false)} className="button small outline">
            Sign in
          </Link>
        )}
      </nav>
    </header>
  );
}
