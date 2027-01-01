'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import {
  MapPin,
  Heart,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Users,
  BedDouble,
  Bath,
  Check,
  CalendarDays,
  Clock3,
  Info,
  Plus,
  CheckCheck,
  LogOut,
} from 'lucide-react';
import { money, monthlyTotal, moveInTotal } from '@stayyaar/domain';
import { api } from '@/lib/api';
import { useStay } from '@/components/providers';
import PropertyImage from '@/components/property-image';
import ReportStay from '@/components/report-stay';
import RoomViewer from '@/components/room/room-viewer';
import Reveal from '@/components/reveal';
const formatDate = (value) =>
  new Date(`${value}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
function Costs({ listing, children }) {
  const [period, setPeriod] = useState('monthly');
  const panel = useRef(null);
  useEffect(() => {
    const element = panel.current;
    const measure = () =>
      element.style.setProperty(
        '--cost-height',
        `${Math.ceil(element.getBoundingClientRect().height)}px`,
      );
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);
  const formattedTotal = money(period === 'monthly' ? monthlyTotal(listing) : moveInTotal(listing));
  const rows =
    period === 'monthly'
      ? [
          ['Base rent', listing.rent],
          ['Maintenance', listing.maintenance],
        ]
      : [
          ['First month + maintenance', monthlyTotal(listing)],
          ['Refundable deposit*', listing.deposit],
          ['One-time fees', listing.oneTimeFee],
        ];
  return (
    <aside ref={panel} className="cost-panel" id="costs">
      <div className="cost-panel-top">
        <span className="eyebrow">THE NUMBERS, IN THE OPEN.</span>
        <span aria-hidden="true">↗</span>
      </div>
      <div className="cost-tabs" aria-label="Cost breakdown">
        <button
          type="button"
          aria-pressed={period === 'monthly'}
          onClick={() => setPeriod('monthly')}
        >
          Every month
        </button>
        <button
          type="button"
          aria-pressed={period === 'move-in'}
          onClick={() => setPeriod('move-in')}
        >
          When you move in
        </button>
      </div>
      <p className="price-heading">
        <strong>
          {money(period === 'monthly' ? monthlyTotal(listing) : moveInTotal(listing))}
        </strong>
        <span>{period === 'monthly' ? '/ month, known costs' : 'known move-in amount'}</span>
      </p>
      <div className="cost-breakdown">
        {rows.map(([label, amount]) => (
          <div className="cost-row" key={label}>
            <span>{label}</span>
            <span>{money(amount)}</span>
          </div>
        ))}
      </div>
      <div className="utility-note">
        <span className="utility-dot" /> Utilities: <strong>{listing.utilities}</strong>
        {listing.utilities !== 'Included' && '. Not included in the totals.'}
      </div>
      {period === 'move-in' && (
        <p className="fine-print">
          *Confirm deposit deductions and refund terms with the owner in writing.
        </p>
      )}
      <div className="cost-underline" />
      <div id="enquire">{children}</div>
      <ReportStay id={listing.id} ownerId={listing.ownerId} />
    </aside>
  );
}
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
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setFormError('');
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      await api.inquire(id, Object.fromEntries(form));
      setSent(true);
    } catch (e) {
      setFormError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <main id="main" className="container content-page">
        <div className="page-header" />
        <div className="empty-state">
          <p className="eyebrow">A SMALL DETOUR.</p>
          <h1>That door’s closed.</h1>
          <p>{error}</p>
          <Link href="/explore" className="button">
            Find another possibility <ArrowUpRight size={18} />
          </Link>
        </div>
      </main>
    );
  if (!listing)
    return (
      <main
        id="main"
        className="container content-page stay-editorial"
        aria-busy="true"
        aria-label="Loading stay details"
      >
        <div className="page-header">
          <div className="skeleton skeleton-title" />
        </div>
        <div className="skeleton detail-loading" />
        <div className="detail-grid">
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      </main>
    );
  const saved = favorites.some((l) => l.id === id),
    today = new Date().toISOString().slice(0, 10),
    earliest = listing.availableFrom > today ? listing.availableFrom : today;
  function nextPhoto(delta) {
    setPhoto((index) => (index + delta + listing.photos.length) % listing.photos.length);
  }
  return (
    <main id="main" className="container content-page stay-editorial">
      <div className="detail-top">
        <Link href="/explore" className="back-link">
          <ArrowLeft size={16} /> Back to the possibilities
        </Link>
        <div className="inline-actions">
          <button
            className="detail-action"
            type="button"
            aria-pressed={compare.includes(id)}
            onClick={() => toggleCompare(id)}
          >
            {compare.includes(id) ? <CheckCheck size={17} /> : <Plus size={17} />}
            <span>{compare.includes(id) ? 'In your comparison' : 'Compare this stay'}</span>
          </button>
          <button
            className={`detail-action ${saved ? 'is-saved' : ''}`}
            type="button"
            aria-label={saved ? 'Unsave this stay' : 'Save this stay'}
            aria-pressed={saved}
            onClick={() => toggleFavorite(listing)}
          >
            <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
            <span>{saved ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>
      <header className="detail-heading">
        <div>
          <p className="eyebrow">
            <span className="live-dot" /> {listing.type.toUpperCase()} /{' '}
            {listing.city.toUpperCase()}
          </p>
          <h1>
            {listing.title}
            <span className="detail-title-star" aria-hidden="true">
              ✳
            </span>
          </h1>
          <p className="location">
            <MapPin size={16} />
            {listing.locality}, {listing.city}
            <span>Approximate area</span>
          </p>
        </div>
        <div className="detail-source-label">
          <span>{listing.isDemo ? 'A LITTLE PREVIEW' : 'FROM THE OWNER'}</span>
          <strong>{listing.isDemo ? 'Sample stay.' : 'Owner-listed.'}</strong>
          <p>
            {listing.isDemo
              ? 'Illustrative photos and details.'
              : 'Details to confirm during your visit.'}
          </p>
        </div>
      </header>
      <div className="gallery-layout">
        <div className="gallery-main">
          <div
            className="detail-photo"
            role="group"
            aria-label="Property photos"
            tabIndex={listing.photos.length > 1 ? 0 : undefined}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') {
                event.preventDefault();
                nextPhoto(1);
              }
              if (event.key === 'ArrowLeft') {
                event.preventDefault();
                nextPhoto(-1);
              }
            }}
          >
            <PropertyImage
              src={listing.photos[photo]}
              priority={photo === 0}
              sizes="(max-width: 900px) 100vw, 800px"
              alt={
                listing.isDemo
                  ? 'Illustrative interior, not an actual available property'
                  : `${listing.title}, photo ${photo + 1}`
              }
            />
            <div className="gallery-photo-label">
              {listing.isDemo ? 'Illustrative photo' : 'Owner-provided photo'}
            </div>
            <div className="gallery-navigation">
              {listing.photos.length > 1 && (
                <button
                  type="button"
                  aria-label="Previous property photo"
                  onClick={() => nextPhoto(-1)}
                >
                  <ArrowLeft size={18} />
                </button>
              )}
              <span aria-live="polite">
                {String(photo + 1).padStart(2, '0')} /{' '}
                {String(listing.photos.length).padStart(2, '0')}
              </span>
              {listing.photos.length > 1 && (
                <button type="button" aria-label="Next property photo" onClick={() => nextPhoto(1)}>
                  <ArrowRight size={18} />
                </button>
              )}
            </div>
          </div>
          {listing.photos.length > 1 && (
            <div className="photo-thumbs">
              {listing.photos.map((url, index) => (
                <button
                  type="button"
                  key={`${index}:${url}`}
                  onClick={() => setPhoto(index)}
                  aria-label={`View photo ${index + 1}`}
                  aria-pressed={photo === index}
                >
                  <PropertyImage src={url} alt="" sizes="85px" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="room-at-a-glance">
          <span className="eyebrow">ROOM FOR YOUR EVERYDAY.</span>
          <span className="glance-art" aria-hidden="true">
            <i />
            <b />
            <em />
          </span>
          <div className="glance-stat">
            <BedDouble size={20} />
            <p>
              <strong>{listing.bedroomOccupants}</strong>
              <span>
                {listing.bedroomOccupants === 1 ? 'person in your bedroom' : 'people per bedroom'}
              </span>
            </p>
          </div>
          <div className="glance-stat">
            <Users size={20} />
            <p>
              <strong>{listing.householdSize}</strong>
              <span>in the whole household</span>
            </p>
          </div>
          <div className="glance-stat">
            <Bath size={20} />
            <p>
              <strong>{listing.bathrooms}</strong>
              <span>{listing.bathrooms === 1 ? 'bathroom' : 'bathrooms'}</span>
            </p>
          </div>
          <p className="glance-footnote">
            Owner-provided details.
            <br />
            The everyday, a little clearer.
          </p>
        </div>
      </div>
      <nav className="detail-section-nav" aria-label="Stay sections">
        <a href="#about">The place</a>
        <a href="#household">The people & space</a>
        <a href="#practical">The practical things</a>
        <a href="#costs">
          The costs <ArrowUpRight size={13} />
        </a>
      </nav>
      <div className="detail-grid">
        <div className="detail-story">
          <section className="detail-section" id="about">
            <p className="eyebrow">01 / A CLOSER LOOK</p>
            <h2>
              A little space.
              <br />
              <em>A lot of possibility.</em>
            </h2>
            <p>{listing.description}</p>
            <div className="amenity-badges">
              {listing.amenities.map((a) => (
                <span key={a}>
                  <Check size={14} />
                  {a}
                </span>
              ))}
            </div>
          </section>
          <Reveal>
            <section className="detail-section" id="household">
              <p className="eyebrow">02 / LIFE BEHIND THE DOOR</p>
              <h2>
                Your space.
                <br />
                <em>And who you share it with.</em>
              </h2>
              <p>
                {listing.householdNotes ||
                  'Household details have not been provided. Ask the owner before arranging a visit.'}
              </p>
              <div className="occupancy-facts">
                <div>
                  <BedDouble size={20} />
                  <strong>
                    {listing.bedroomOccupants === 1
                      ? 'Your own bedroom'
                      : `${listing.bedroomOccupants} per bedroom`}
                  </strong>
                  <span>
                    {listing.bedroomOccupants === 1
                      ? 'A little more personal space.'
                      : 'Shared sleeping space.'}
                  </span>
                </div>
                <div>
                  <Users size={20} />
                  <strong>{listing.householdSize} in the home</strong>
                  <span>Includes everyone in the household.</span>
                </div>
              </div>
              <div className="detail-room-concept">
                <RoomViewer compact occupants={listing.bedroomOccupants} />
              </div>
              <p className="fine-print">
                {listing.householdSource}. The 3D room is a concept illustration; furniture,
                dimensions and layout are not verified. Resident identities and private routines are
                not published.
              </p>
            </section>
          </Reveal>
          <Reveal>
            <section className="detail-section" id="practical">
              <p className="eyebrow">03 / THE PRACTICAL LITTLE THINGS</p>
              <h2>
                Know before
                <br />
                <em>you pack.</em>
              </h2>
              <div className="practical-grid">
                <div>
                  <CalendarDays size={20} />
                  <span>Available from</span>
                  <strong>{formatDate(listing.availableFrom)}</strong>
                </div>
                <div>
                  <Clock3 size={20} />
                  <span>Minimum stay</span>
                  <strong>
                    {listing.minStayMonths} {listing.minStayMonths === 1 ? 'month' : 'months'}
                  </strong>
                </div>
                <div>
                  <LogOut size={20} />
                  <span>Notice period</span>
                  <strong>{listing.noticeDays} days</strong>
                </div>
              </div>
              <h3 className="house-rules-heading">A little house etiquette.</h3>
              <p>
                {listing.houseRules ||
                  'House rules have not been provided. Ask the owner about visitors, quiet hours and shared spaces.'}
              </p>
            </section>
          </Reveal>
          <section className="visit-note">
            <Info size={27} />
            <div>
              <h3>Ask. Visit. Then decide.</h3>
              <p>
                Check the property and written terms before sharing documents or paying. Listings
                are not independently verified, and StayYaar does not take deposits or reservations.
              </p>
            </div>
          </section>
        </div>
        <Costs listing={listing}>
          {sent ? (
            <div className="enquiry-success" role="status">
              <span>
                <Check size={25} />
              </span>
              <h3>A conversation has begun.</h3>
              <p>Your enquiry was saved. Keep track of the response in your inbox.</p>
              <Link href="/inquiries" className="button">
                Open your enquiries <ArrowUpRight size={17} />
              </Link>
            </div>
          ) : user?.id === listing.ownerId ? (
            <Link href={`/dashboard/listing?id=${id}`} className="button">
              Manage your stay <ArrowUpRight size={17} />
            </Link>
          ) : user && !user.emailVerified && user.requiresEmailVerification ? (
            <div className="utility-note">
              <p>Confirm your email before contacting an owner.</p>
              <Link href="/account" className="text-link">
                Verify in My account
              </Link>
            </div>
          ) : user ? (
            <form className="inquiry-form" onSubmit={submit}>
              <h3>Could this be your place?</h3>
              <p className="fine-print">Start with a conversation.</p>
              <label className="field">
                Your preferred move-in
                <input required type="date" name="moveIn" min={earliest} defaultValue={earliest} />
              </label>
              <label className="field">
                Say hello to the owner
                <textarea
                  name="message"
                  required
                  minLength={20}
                  maxLength={2000}
                  placeholder="A little about you, a question about the stay, or a good time for a visit…"
                />
              </label>
              <p className="fine-print">
                This shares your name, email and message with the owner. An enquiry is a
                conversation, never a booking.
              </p>
              {formError && (
                <p role="alert" className="error">
                  {formError}
                </p>
              )}
              <button className="button" disabled={busy}>
                {busy ? 'Sending your hello…' : 'Start a conversation'}
                <ArrowUpRight size={17} />
              </button>
            </form>
          ) : (
            <div className="signed-out-enquiry">
              <h3>Could this be your place?</h3>
              <p>
                Sign in to ask the owner about a visit, house rules, or the details that matter to
                you.
              </p>
              <Link href={`/login?next=/stays/${encodeURIComponent(id)}`} className="button">
                Say hello to the owner <ArrowUpRight size={17} />
              </Link>
              <small>A conversation, never a booking.</small>
            </div>
          )}
        </Costs>
      </div>
      <div className="detail-next">
        <span>STILL EXPLORING?</span>
        <Link href="/explore">
          There’s more room out there. <ArrowUpRight size={24} />
        </Link>
      </div>
    </main>
  );
}
