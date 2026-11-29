"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DoorOpen, Heart, Menu, X } from "lucide-react";
import { useState } from "react";
import { useStay } from "./providers";
export default function Header() {
  const { user, logout, compare } = useStay(),
    path = usePathname();
  const [open, setOpen] = useState(false);
  const nav = [
    ["/explore", "Find a stay"],
    ["/how-it-works", "The StayYaar way"],
    ["/compare", `Compare${compare.length ? ` (${compare.length})` : ""}`],
  ];
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="StayYaar home">
        <span className="brand-mark">
          <DoorOpen size={23} />
        </span>
        StayYaar<span className="brand-dot">.</span>
      </Link>
      <button
        className="icon-button mobile-menu"
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav className={open ? "nav open" : "nav"} aria-label="Main navigation">
        {nav.map(([url, label]) => (
          <Link
            key={url}
            href={url}
            onClick={() => setOpen(false)}
            aria-current={path === url ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
        <Link
          href="/saved"
          onClick={() => setOpen(false)}
          className="saved-nav"
        >
          <Heart size={17} /> Saved
        </Link>
        {user ? (
          <>
            <Link href="/inquiries" onClick={() => setOpen(false)}>
              Enquiries
            </Link>
            {user.role === "owner" && (
              <Link href="/dashboard" onClick={() => setOpen(false)}>
                Owner studio
              </Link>
            )}
            <button onClick={logout} className="button small outline">
              Sign out
            </button>
          </>
        ) : (
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="button small outline"
          >
            Come on in
          </Link>
        )}
      </nav>
    </header>
  );
}
