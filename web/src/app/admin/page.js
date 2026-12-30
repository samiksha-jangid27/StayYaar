'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { money, monthlyTotal } from '@stayyaar/domain';
import { api } from '@/lib/api';
import { useStay } from '@/components/providers';
import AccountGate from '@/components/account-gate';
import PropertyImage from '@/components/property-image';
import { AccountShell, ActionForm } from '@/components/account-ui';
const tabs = [
  ['listings', 'Listings'],
  ['reports', 'Reports'],
  ['invitations', 'Invite a host'],
  ['jobs', 'Background jobs'],
  ['audit', 'Audit history'],
];
const date = (value) => new Date(Number(value)).toLocaleString();
function ListingReview({ item, refresh }) {
  return (
    <article className="account-panel">
      <div className="admin-facts">
        <span className="pill">{item.review?.state || item.status}</span>
        <span>
          {item.city} · {item.type}
        </span>
        <span>{money(monthlyTotal(item))}/month</span>
      </div>
      <h2>{item.title}</h2>
      <p>
        {item.ownerName} · {item.ownerEmail} ·{' '}
        {item.ownerEmailVerified ? 'Email confirmed' : 'Email unconfirmed'}
      </p>
      <p className="fine-print">
        Email access and editorial review do not verify identity, ownership, safety or physical
        condition.
      </p>
      <div className="admin-photos">
        {item.photos.map((src, i) => (
          <div className="admin-photo" key={`${i}:${src}`}>
            <PropertyImage src={src} alt={`Submitted property photo ${i + 1}`} sizes="170px" />
          </div>
        ))}
      </div>
      <details>
        <summary>Read submitted details</summary>
        <div className="privacy-copy">
          <p>{item.description}</p>
          <dl className="review-facts">
            {Object.entries({
              Area: item.locality,
              Address: item.address,
              Rent: money(item.rent),
              Maintenance: money(item.maintenance),
              Utilities: item.utilities,
              Deposit: money(item.deposit),
              'One-time fees': money(item.oneTimeFee),
              'Available from': item.availableFrom,
              'Minimum months': item.minStayMonths,
              'House rules': item.houseRules,
              'Who lives here': item.householdNotes,
              Amenities: item.amenities?.join(', '),
            }).map(([label, value]) => (
              <div key={label}>
                <dt>
                  <strong>{label}</strong>
                </dt>
                <dd>
                  {typeof value === 'object'
                    ? JSON.stringify(value)
                    : String(value ?? 'Not provided')}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </details>
      {item.review?.reason && (
        <p className="utility-note">Previous decision: {item.review.reason}</p>
      )}
      <ActionForm
        label="Record decision"
        run={async (values) => {
          await api.reviewListing(item.id, values);
          refresh();
        }}
      >
        <label className="field">
          Decision
          <select name="action" required>
            {item.review?.state === 'pending' && (
              <>
                <option value="approve">Approve publication</option>
                <option value="reject">Return for changes</option>
              </>
            )}
            <option value="archive">Archive listing</option>
          </select>
        </label>
        <label className="field">
          Reason
          <textarea
            name="reason"
            maxLength={1000}
            placeholder="Required for returning or archiving a listing (at least 10 characters)."
          />
        </label>
      </ActionForm>
    </article>
  );
}
function ReportReview({ item, refresh }) {
  return (
    <article className="account-panel">
      <p className="eyebrow">PRIVATE REPORT · {item.category}</p>
      <h2>{item.listing_title || 'Removed listing'}</h2>
      <p className="admin-facts">
        From {item.reporter_name} · {date(item.created_at)} · {item.state}
      </p>
      <p>{item.message || 'Message removed after account closure.'}</p>
      <Link className="text-link" href={`/stays/${encodeURIComponent(item.listing_id)}`}>
        Open listing
      </Link>
      {item.state === 'open' ? (
        <ActionForm
          label="Resolve report"
          run={async (values) => {
            await api.resolveReport(item.id, values);
            refresh();
          }}
        >
          <label className="field">
            Outcome
            <select name="state">
              <option value="reviewed">Reviewed and addressed</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </label>
          <label className="field">
            Resolution
            <textarea name="resolution" minLength={10} maxLength={1000} required />
          </label>
          <p className="fine-print">
            Resolving a report records the outcome. Archive a listing separately in the Listings tab
            if needed.
          </p>
        </ActionForm>
      ) : (
        <p className="utility-note">{item.resolution}</p>
      )}
    </article>
  );
}
function Results({ tab, state, page, setPage, onChange }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    api
      .adminList(tab, { page, limit: 20, ...(state ? { state } : {}) })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [tab, state, page, revision]);
  function refresh() {
    setError('');
    setData(null);
    setRevision((n) => n + 1);
    onChange();
  }
  if (error)
    return (
      <div className="empty-state">
        <p className="error" role="alert">
          {error}
        </p>
        <button className="button outline" onClick={refresh}>
          Try again
        </button>
      </div>
    );
  if (!data) return <div className="skeleton" aria-label="Loading staff records" />;
  return (
    <>
      <div className="admin-list">
        {!data.items.length ? (
          <div className="empty-state">
            <h2>All clear here.</h2>
            <p>No {tab} match this view.</p>
          </div>
        ) : (
          data.items.map((item) =>
            tab === 'listings' ? (
              <ListingReview key={item.id} item={item} refresh={refresh} />
            ) : tab === 'reports' ? (
              <ReportReview key={item.id} item={item} refresh={refresh} />
            ) : tab === 'jobs' ? (
              <article className="account-panel" key={item.id}>
                <h3>
                  {item.kind === 'account-erasure' ? 'Account content cleanup' : 'Account email'}
                </h3>
                <div className="admin-facts">
                  <span>{item.state}</span>
                  <span>{item.attempts} attempts</span>
                  <span>{date(item.updated_at)}</span>
                </div>
                {item.last_error && <p className="utility-note">Last error: {item.last_error}</p>}
                <p className="fine-print">Reference: {item.id}</p>
                {item.kind === 'account-erasure' && item.state === 'failed' && (
                  <ActionForm
                    label="Retry account cleanup"
                    run={async () => {
                      await api.retryCleanup(item.id);
                      refresh();
                    }}
                  />
                )}
                {item.kind === 'email' && item.state === 'failed' && (
                  <p className="fine-print">
                    Email links expire. The account holder should request a fresh link.
                  </p>
                )}
              </article>
            ) : (
              <article className="account-panel" key={item.id}>
                <h3>{item.action}</h3>
                <p className="admin-facts">
                  {item.actor_name || 'Offline operator'} · {date(item.created_at)}
                </p>
                <p className="fine-print">Resource: {item.resource_id}</p>
              </article>
            ),
          )
        )}
      </div>
      <div className="admin-pagination">
        <button
          className="button small outline"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </button>
        <span>
          Page {page} of {Math.max(1, data.pages)} · {data.total} records
        </span>
        <button
          className="button small outline"
          disabled={page >= data.pages}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}
function StaffConsole() {
  const { user } = useStay(),
    [tab, setTab] = useState('listings'),
    [state, setState] = useState('pending'),
    [page, setPage] = useState(1),
    [stats, setStats] = useState(null),
    [error, setError] = useState(''),
    [overviewRevision, setOverviewRevision] = useState(0);
  useEffect(() => {
    let active = true;
    if (user.isAdmin && user.emailVerified)
      api
        .adminOverview()
        .then((value) => {
          if (active) setStats(value);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    return () => {
      active = false;
    };
  }, [user, overviewRevision]);
  if (!user.isAdmin || !user.emailVerified)
    return (
      <div className="empty-state">
        <h2>Staff access is required.</h2>
        <p>This console is available to verified accounts granted staff access by the operator.</p>
        <Link className="button" href="/account">
          My account
        </Link>
      </div>
    );
  return (
    <>
      {stats && (
        <div className="admin-stats">
          {Object.entries({
            'Awaiting review': stats.pending_listings,
            'Open reports': stats.open_reports,
            'Queued jobs': stats.pending_jobs,
            'Failed jobs': stats.failed_jobs,
          }).map(([label, count]) => (
            <div className="stat-box" key={label}>
              <strong>{count}</strong>
              <p>{label}</p>
            </div>
          ))}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="admin-tabs" aria-label="Staff sections">
        {tabs.map(([key, label]) => (
          <button
            type="button"
            className="button small outline"
            key={key}
            aria-pressed={tab === key}
            onClick={() => {
              setTab(key);
              setPage(1);
              setState(key === 'listings' ? 'pending' : key === 'reports' ? 'open' : '');
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'invitations' ? (
        <section className="account-panel">
          <h2>Welcome a host.</h2>
          <p>
            Send an invitation after completing your host onboarding checks. The code is
            email-bound, single-use, and expires after three days.
          </p>
          <ActionForm
            label="Send host invitation"
            run={({ email }) => api.inviteOwner(email)}
            success="Invitation email queued. The recipient can open it to create or upgrade their account."
          >
            <label className="field">
              Host email
              <input name="email" type="email" autoComplete="off" maxLength={254} required />
            </label>
          </ActionForm>
        </section>
      ) : (
        <>
          {['listings', 'reports'].includes(tab) && (
            <label className="field admin-filter">
              Show
              <select
                value={state}
                onChange={(event) => {
                  setState(event.target.value);
                  setPage(1);
                }}
              >
                {(tab === 'listings'
                  ? ['pending', 'published', 'rejected', 'archived']
                  : ['open', 'reviewed', 'dismissed']
                ).map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Results
            key={`${tab}:${state}:${page}`}
            tab={tab}
            state={state}
            page={page}
            setPage={setPage}
            onChange={() => setOverviewRevision((n) => n + 1)}
          />
        </>
      )}
    </>
  );
}
export default function Admin() {
  return (
    <AccountShell
      eyebrow="CARE BEHIND THE SCENES"
      title={
        <>
          Keep the doors <em>honest.</em>
        </>
      }
      description="Review submitted stays, handle private reports, and monitor account jobs."
    >
      <AccountGate next="/admin">
        <StaffConsole />
      </AccountGate>
    </AccountShell>
  );
}
