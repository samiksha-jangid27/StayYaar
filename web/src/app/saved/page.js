'use client';
import Link from 'next/link';
import { useStay } from '@/components/providers';
import ListingCard from '@/components/listing-card';
export default function Saved() {
  const { user, loading, favorites } = useStay();
  return (
    <main id="main" className="container content-page">
      <div className="page-header">
        <p className="eyebrow">A FEW PLACES THAT FEEL RIGHT</p>
        <h1>
          Your little <em>shortlist.</em>
        </h1>
        <p>Keep the possibilities together. Take your time choosing.</p>
      </div>
      {loading ? (
        <p>Opening your saved stays…</p>
      ) : !user ? (
        <div className="empty-state">
          <h2>A place for your favourites.</h2>
          <p>Sign in to keep your shortlist across web and mobile.</p>
          <Link href="/login?next=/saved" className="button">
            Sign in
          </Link>
        </div>
      ) : favorites.length ? (
        <div className="listing-grid">
          {favorites.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>Leave a little room for possibility.</h2>
          <p>Tap a heart on any stay to save it here.</p>
          <Link href="/explore" className="button">
            Find a stay
          </Link>
        </div>
      )}
    </main>
  );
}
