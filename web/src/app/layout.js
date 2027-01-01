import { Bricolage_Grotesque, Instrument_Serif, DM_Sans } from 'next/font/google';
import Link from 'next/link';
import { Providers } from '@/components/providers';
import Header from '@/components/header';
import SkipLink from '@/components/skip-link';
import InstallableApp from '@/components/installable-app';
import './globals.css';
import './discovery.css';
const heading = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-heading',
});
const serif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-serif',
});
const body = DM_Sans({ subsets: ['latin'], variable: '--font-body' });
export const metadata = {
  title: {
    default: 'StayYaar — Find your stay, yaar!',
    template: '%s · StayYaar',
  },
  description:
    'Find a room, a home, and a little belonging. Explore PGs, shared rooms and rentals with clear costs and household details.',
};
export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${heading.variable} ${serif.variable} ${body.variable}`}
    >
      <body>
        <InstallableApp />
        <Providers>
          <SkipLink />
          <Header />
          {children}
          <footer className="site-footer">
            <div>
              <Link href="/" className="brand">
                StayYaar.
              </Link>
              <p>A room. Your rhythm. A new beginning.</p>
            </div>
            <div>
              <Link href="/how-it-works">How it works</Link>
              <Link href="/privacy">Your data</Link>
              <Link href="/dashboard">List your space</Link>
              <a href="mailto:samikshajangid30@gmail.com">Get in touch</a>
            </div>
            <p className="footer-note">
              Built with care. Demo properties are illustrative; no bookings or payments are taken.
            </p>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
