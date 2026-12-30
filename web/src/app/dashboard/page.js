'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { money, monthlyTotal } from '@stayyaar/domain';
import { api } from '@/lib/api';
import { useStay } from '@/components/providers';
import AccountGate from '@/components/account-gate';
import PropertyImage from '@/components/property-image';
function Studio() {
  const { user } = useStay(),
    [listings, setListings] = useState(null),
    [error, setError] = useState('');
  useEffect(() => {
    if (user?.role === 'owner')
      api
        .ownerListings()
        .then((r) => setListings(r.listings))
        .catch((e) => setError(e.message));
  }, [user]);
  return (
    <>
      <div className="dashboard-top">
        <div className="page-header">
          <p className="eyebrow">A GOOD HOME STARTS WITH CLEAR DETAILS</p>
          <h1>
            Your owner <em>studio.</em>
          </h1>
          <p>Help someone see the everyday life behind your listing.</p>
        </div>
        <Link href="/dashboard/listing" className="button">
          Add a stay
        </Link>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {listings ? (
        <>
          <div className="dashboard-grid">
            <div className="stat-box">
              <strong>{listings.length}</strong>
              <p>Total stays</p>
            </div>
            <div className="stat-box">
              <strong>{listings.filter((l) => l.status === 'published').length}</strong>
              <p>Published</p>
            </div>
            <div className="stat-box">
              <strong>{listings.filter((l) => l.status === 'draft').length}</strong>
              <p>Drafts</p>
            </div>
          </div>
          {listings.length ? (
            listings.map((l) => (
              <article className="manage-row" key={l.id}>
                <div className="manage-photo">
                  <PropertyImage src={l.photos[0]} alt="" sizes="150px" />
                </div>
                <div>
                  <span className={`status ${l.status}`}>
                    {l.review?.state === 'pending' ? 'Awaiting review' : l.status}
                  </span>
                  {l.review?.reason && (
                    <p className="utility-note">Review note: {l.review.reason}</p>
                  )}
                  <h3>{l.title}</h3>
                  <p className="muted">
                    {l.locality}, {l.city} · {money(monthlyTotal(l))}/month
                  </p>
                </div>
                <Link className="button small outline" href={`/dashboard/listing?id=${l.id}`}>
                  Edit stay
                </Link>
              </article>
            ))
          ) : (
            <div className="empty-state">
              <h2>Your first open door.</h2>
              <p>Add a stay with photos, clear costs and honest household details.</p>
            </div>
          )}
        </>
      ) : (
        <p>Opening your listings…</p>
      )}
      <div className="inline-actions">
        <Link href="/inquiries" className="text-link">
          Manage guest enquiries
        </Link>
      </div>
    </>
  );
}
export default function Dashboard() {
  return (
    <main id="main" className="container content-page">
      <AccountGate owner>
        <Studio />
      </AccountGate>
    </main>
  );
}
