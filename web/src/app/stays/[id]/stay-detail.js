'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, Heart, Users, Check } from 'lucide-react';
import { money, monthlyTotal, moveInTotal } from '@stayyaar/domain';
import { api } from '@/lib/api';
import { useStay } from '@/components/providers';
import PropertyImage from '@/components/property-image';
import ReportStay from '@/components/report-stay';
export default function StayDetail({ id }) {
  const [listing, setListing] = useState(null),
    [error, setError] = useState(''),
    [photo, setPhoto] = useState(0),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [formError, setFormError] = useState('');
  const { user, favorites, toggleFavorite, toggleCompare, compare } = useStay();
  useEffect(() => {
    let active = true;
    api
      .listing(id)
      .then((r) => {
        if (active) setListing(r.listing);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id]);
  async function submit(e) {
    e.preventDefault();
    setFormError('');
    setBusy(true);
    const form = new FormData(e.currentTarget);
    try {
      await api.inquire(id, Object.fromEntries(form));
      setSent(true);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <main id="main" className="container content-page">
        <div className="page-header" />
        <div className="empty-state">
          <h1>Door not found.</h1>
          <p>{error}</p>
          <Link href="/explore" className="button">
            Explore other stays
          </Link>
        </div>
      </main>
    );
  if (!listing)
    return (
      <main id="main" className="container content-page">
        <div className="page-header" />
        <div className="skeleton" />
      </main>
    );
  const saved = favorites.some((l) => l.id === id),
    today = new Date().toISOString().slice(0, 10),
    earliest = listing.availableFrom > today ? listing.availableFrom : today;
  return (
    <main id="main" className="container content-page">
      <div className="detail-top">
        <Link href="/explore" className="text-link">
          All stays
        </Link>
        <div className="inline-actions">
          <button className="button small outline" onClick={() => toggleCompare(id)}>
            {compare.includes(id) ? 'Added to comparison' : 'Compare stay'}
          </button>
          <button
            className="icon-button"
            aria-label={saved ? 'Unsave this stay' : 'Save this stay'}
            aria-pressed={saved}
            onClick={() => toggleFavorite(listing)}
          >
            <Heart fill={saved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
      <div className="detail-heading">
        <span className="pill">{listing.type}</span>
        <h1>{listing.title}</h1>
        <p className="location">
          <MapPin size={17} />
          {listing.locality}, {listing.city} · Approximate area
        </p>
      </div>
      <div className="detail-photo">
        <PropertyImage
          src={listing.photos[photo]}
          sizes="(max-width: 900px) 100vw, 1200px"
          alt={
            listing.isDemo
              ? 'Illustrative interior, not an actual available property'
              : `${listing.title}, photo ${photo + 1}`
          }
        />
        <span>
          {listing.isDemo
            ? 'Demo stay · illustrative photo'
            : 'Owner-provided photo · not independently verified'}
        </span>
      </div>
      {listing.photos.length > 1 && (
        <div className="photo-thumbs">
          {listing.photos.map((url, index) => (
            <button
              key={url}
              onClick={() => setPhoto(index)}
              aria-label={`View photo ${index + 1}`}
              aria-pressed={photo === index}
            >
              <PropertyImage src={url} alt="" sizes="85px" />
            </button>
          ))}
        </div>
      )}
      <div className="detail-grid">
        <div>
          <section className="detail-section">
            <h2>Make room for everyday life.</h2>
            <p>{listing.description}</p>
            <div className="pills">
              {listing.amenities.map((a) => (
                <span className="pill" key={a}>
                  <Check size={13} /> {a}
                </span>
              ))}
            </div>
          </section>
          <section className="detail-section">
            <h2>
              <Users size={24} /> The people & the space
            </h2>
            <div className="pills">
              <span className="pill">
                {listing.bedroomOccupants} {listing.bedroomOccupants === 1 ? 'person' : 'people'} in
                your bedroom
              </span>
              <span className="pill">{listing.householdSize} in the household</span>
              <span className="pill">
                {listing.bathrooms} {listing.bathrooms === 1 ? 'bathroom' : 'bathrooms'}
              </span>
            </div>
            <p style={{ marginTop: 20 }}>
              {listing.householdNotes ||
                'Household details have not been provided. Ask the owner before arranging a visit.'}
            </p>
            <p className="fine-print" style={{ marginTop: 16 }}>
              {listing.householdSource}. Resident identities, contact details, and private routines
              are not published.
            </p>
          </section>
          <section className="detail-section">
            <h2>The practical little details</h2>
            <div className="cost-row">
              <span>Available from</span>
              <strong>{listing.availableFrom}</strong>
            </div>
            <div className="cost-row">
              <span>Minimum stay</span>
              <strong>{listing.minStayMonths} months</strong>
            </div>
            <div className="cost-row">
              <span>Notice period</span>
              <strong>{listing.noticeDays} days</strong>
            </div>
            <p style={{ marginTop: 20 }}>
              {listing.houseRules || 'House rules have not been provided.'}
            </p>
          </section>
          <section className="detail-section">
            <h2>Ask. Visit. Then decide.</h2>
            <p>
              Owner verification and verified-tenant reviews are not available yet. Check the
              property and written terms before sharing documents or making a payment. StayYaar does
              not take deposits or reservations.
            </p>
          </section>
        </div>
        <aside className="cost-panel">
          <h2>A clear look at the costs</h2>
          <p className="price-heading">
            <strong>{money(monthlyTotal(listing))}</strong>
            <span> / month known cost</span>
          </p>
          <div className="cost-row">
            <span>Base rent</span>
            <span>{money(listing.rent)}</span>
          </div>
          <div className="cost-row">
            <span>Maintenance</span>
            <span>{money(listing.maintenance)}</span>
          </div>
          <div className="cost-row total">
            <span>Known recurring total</span>
            <span>{money(monthlyTotal(listing))}</span>
          </div>
          <div className="utility-note">
            Utilities: <strong>{listing.utilities}</strong>
            {listing.utilities !== 'Included' && '. These costs are not included in the total.'}
          </div>
          <div className="cost-row">
            <span>Refundable deposit*</span>
            <span>{money(listing.deposit)}</span>
          </div>
          <div className="cost-row">
            <span>One-time fees</span>
            <span>{money(listing.oneTimeFee)}</span>
          </div>
          <div className="cost-row total">
            <span>Known move-in amount</span>
            <span>{money(moveInTotal(listing))}</span>
          </div>
          <p className="fine-print">
            Includes first month, deposit and one-time fees. *Confirm deposit deductions and refund
            terms in writing.
          </p>
          {sent ? (
            <div className="success" style={{ marginTop: 25 }}>
              Your enquiry is on its way.{' '}
              <Link href="/inquiries" className="text-link">
                Follow it here
              </Link>
              .
            </div>
          ) : user && !user.emailVerified && user.requiresEmailVerification ? (
            <div className="utility-note">
              <p>Confirm your email before contacting an owner.</p>
              <Link href="/account" className="text-link">
                Verify in My account
              </Link>
            </div>
          ) : user && user.id !== listing.ownerId ? (
            <form className="inquiry-form" onSubmit={submit}>
              <h3>Let’s start a conversation.</h3>
              <label className="field">
                Preferred move-in
                <input required type="date" name="moveIn" min={earliest} defaultValue={earliest} />
              </label>
              <label className="field">
                A note for the owner
                <textarea
                  name="message"
                  required
                  minLength={20}
                  maxLength={2000}
                  placeholder="Introduce yourself and ask about a visit, house rules, or anything that matters to you."
                />
              </label>
              <p className="fine-print">
                Sending shares your name, email and message with this owner. This is an enquiry, not
                a booking.
              </p>
              {formError && (
                <p role="alert" className="error">
                  {formError}
                </p>
              )}
              <button className="button" disabled={busy}>
                {busy ? 'Sending…' : 'Enquire about this stay'}
              </button>
            </form>
          ) : user?.id === listing.ownerId ? (
            <Link href={`/dashboard/listing?id=${id}`} className="button" style={{ marginTop: 20 }}>
              Manage your stay
            </Link>
          ) : (
            <Link
              href={`/login?next=/stays/${id}`}
              className="button"
              style={{ marginTop: 20, width: '100%' }}
            >
              Sign in to enquire
            </Link>
          )}
          <ReportStay id={id} ownerId={listing.ownerId} />
        </aside>
      </div>
    </main>
  );
}
