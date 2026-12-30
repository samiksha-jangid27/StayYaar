import Link from 'next/link';
export const metadata = { title: 'Your data on StayYaar' };
export default function Privacy() {
  return (
    <main id="main" className="container content-page account-page">
      <div className="page-header">
        <p className="eyebrow">CLEAR FROM THE START</p>
        <h1>
          Your data. <em>In plain words.</em>
        </h1>
        <p>This describes the current discovery and enquiry features.</p>
      </div>
      <div className="account-panel privacy-copy">
        <h2>What we store</h2>
        <p>
          Your name, email, password hash, saved stays, enquiries and any listings or reports you
          submit. We use an essential session cookie on the website; the native app stores its
          session in device storage. Passwords are hashed with Argon2id.
        </p>
        <h2>Who sees what</h2>
        <p>
          Published listings are public. Sending an enquiry shares your name, email and message with
          that listing’s owner. Staff can review listing details, owner contact information and
          private reports. A report is not shown to other visitors or its listing’s owner. Do not
          include identity documents, bank details or someone else’s private information in listings
          or messages.
        </p>
        <h2>Email and operation</h2>
        <p>
          Account emails go through the operator’s configured SMTP provider. Hosting, database and
          email providers process the data needed to deliver their services. Request logs contain
          operational metadata rather than message bodies or passwords. Listings may use externally
          hosted photos; loading them contacts that image host.
        </p>
        <h2>Your controls</h2>
        <p>
          Use My account to update your name, request verification, or close your account using your
          password. Closure immediately disables login and hides your listings; queued cleanup
          removes your stored listing content and message text. Minimal records remain to keep
          relationships and staff audit history consistent.
        </p>
        <h2>Backups and limits</h2>
        <p>
          Deletion does not erase existing backup copies immediately. The prepared backup workflows
          use a 14-day retention setting when enabled; the operator must configure, monitor and
          honour that schedule. Platform provider retention may differ. This project does not
          currently process bookings, payments, identity checks or verified-tenant reviews.
        </p>
        <h2>Questions</h2>
        <p>
          Contact{' '}
          <a className="text-link" href="mailto:samikshajangid30@gmail.com">
            samikshajangid30@gmail.com
          </a>{' '}
          for data questions. For account settings,{' '}
          <Link className="text-link" href="/account">
            open My account
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
