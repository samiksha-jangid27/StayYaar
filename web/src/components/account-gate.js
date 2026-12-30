'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStay } from './providers';
export default function AccountGate({ owner = false, next = null, children }) {
  const { user, loading } = useStay();
  const pathname = usePathname();
  if (loading) return <p>Opening your space…</p>;
  if (!user)
    return (
      <div className="empty-state">
        <h2>Let’s get you settled in.</h2>
        <p>Sign in to open your account.</p>
        <Link
          href={`/login?next=${encodeURIComponent(owner ? '/dashboard' : next || pathname || '/account')}`}
          className="button"
        >
          Sign in
        </Link>
      </div>
    );
  if (owner && user.role !== 'owner')
    return (
      <div className="empty-state">
        <h2>This space is for property owners.</h2>
        <p>
          Your account is set up to find a stay. If you have received a host invitation, open its
          email link while signed in to this account.
        </p>
        <Link href="/explore" className="button">
          Find your stay
        </Link>
      </div>
    );
  return children;
}
