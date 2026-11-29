import Link from "next/link";
import { Search, ReceiptText, MessageCircle } from "lucide-react";
export const metadata = { title: "The StayYaar way" };
export default function How() {
  return (
    <main id="main" className="container content-page">
      <div className="page-header">
        <p className="eyebrow">A LITTLE LESS UNCERTAINTY</p>
        <h1>
          New address.
          <br />
          <em>Clearer beginnings.</em>
        </h1>
        <p>
          For students, professionals, people relocating, and anyone who needs a
          place for a little while. Here’s how we make searching feel a little
          more human.
        </p>
      </div>
      <div className="story-grid">
        <article>
          <Search size={30} />
          <h2>Find your kind of everyday.</h2>
          <p>
            Explore by city, monthly cost, room type, move-in date, and the
            amenities that fit your routine. Save a shortlist that follows you
            across web and mobile.
          </p>
        </article>
        <article>
          <ReceiptText size={30} />
          <h2>Put the details side by side.</h2>
          <p>
            Compare rent, maintenance, deposits, house rules and sharing
            arrangements. Metered or missing utility costs are clearly marked,
            never quietly treated as zero.
          </p>
        </article>
        <article>
          <MessageCircle size={30} />
          <h2>Start with a conversation.</h2>
          <p>
            Send an enquiry to an owner. Arrange a visit and confirm the
            practical details together. Your contact information stays private
            until you choose to enquire.
          </p>
        </article>
      </div>
      <div className="principle-note">
        <h2>
          Trust is a process, <em>not a badge.</em>
        </h2>
        <p>
          This release does not independently verify properties or owners, take
          bookings, process payments, or publish verified-tenant reviews. Sample
          listings and photos are labelled. Household details come from the
          owner; resident identities and private routines are not displayed.
        </p>
        <p style={{ marginTop: 15 }}>
          Ask for written costs and terms, visit the property, and check who you
          will share the bedroom and home with before committing.
        </p>
      </div>
      <div className="inline-actions">
        <Link href="/explore" className="button">
          Find my stay
        </Link>
        <Link href="/dashboard" className="text-link">
          I have a space to share
        </Link>
      </div>
    </main>
  );
}
