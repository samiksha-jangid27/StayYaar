"use client";
import Link from "next/link";
import { useStay } from "./providers";
export default function AccountGate({ owner = false, children }) {
  const { user, loading } = useStay();
  if (loading) return <p>Opening your space…</p>;
  if (!user)
    return (
      <div className="empty-state">
        <h2>Let’s get you settled in.</h2>
        <p>Sign in to open your account.</p>
        <Link
          href={owner ? "/login?next=/dashboard" : "/login?next=/inquiries"}
          className="button"
        >
          Sign in
        </Link>
      </div>
    );
  if (owner && user.role !== "owner")
    return (
      <div className="empty-state">
        <h2>This space is for property owners.</h2>
        <p>
          Your account is set up to find a stay. To manage properties, create an
          owner account with a different email.
        </p>
        <Link href="/explore" className="button">
          Find your stay
        </Link>
      </div>
    );
  return children;
}
