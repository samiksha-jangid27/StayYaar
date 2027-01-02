import Link from 'next/link';
import { ArrowUpRight, ArrowRight, MapPin, ReceiptText, Users, MessageCircle } from 'lucide-react';
import SearchBar from '@/components/search-bar';
import Featured from '@/components/featured';
import RoomViewer from '@/components/room/room-viewer';
import Reveal from '@/components/reveal';
const cities = [
  ['Bengaluru', 'New city. New possibilities.'],
  ['Pune', 'A little more room to breathe.'],
  ['Delhi', 'Find your corner of the capital.'],
  ['Jaipur', 'Settle into a different rhythm.'],
];
export default function Home() {
  return (
    <main id="main" className="spatial-home">
      <section className="spatial-hero" aria-label="Find your next home">
        <RoomViewer interactiveChoice immersive />
        <div className="spatial-copy">
          <p className="eyebrow">
            <span className="live-dot" /> SPACES FOR REAL LIFE
          </p>
          <h1>
            Find your
            <br />
            <span>next home.</span>
          </h1>
          <p>
            For a fresh start. A new city. Or just for now.
            <br />
            Rooms, PGs and rentals—with the details that matter.
          </p>
          <Link className="spatial-cta" href="/explore">
            Explore stays{' '}
            <span>
              <ArrowUpRight size={23} />
            </span>
          </Link>
        </div>
        <div className="spatial-search" id="find-your-place">
          <div className="spatial-search-label">
            <span>YOUR SEARCH STARTS HERE</span>
          </div>
          <SearchBar />
          <div className="search-suggestions">
            <span>Popular searches</span>
            <Link href="/explore?city=Bengaluru">Bengaluru</Link>
            <Link href="/explore?city=Pune">Pune</Link>
            <Link href="/explore?maxRent=10000">
              Under ₹10,000 <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>
      </section>
      <div className="home-principles">
        <span>
          <ReceiptText size={17} /> Costs in the open
        </span>
        <span>
          <Users size={17} /> Know the shared space
        </span>
        <span>
          <MessageCircle size={17} /> Speak to the owner
        </span>
        <Link href="/how-it-works">
          How it works <ArrowRight size={16} />
        </Link>
      </div>
      <Reveal>
        <section className="section container home-stays" id="open-doors">
          <div className="section-heading">
            <div>
              <p className="eyebrow">01 / THE STAY EDIT</p>
              <h2>
                Good spaces.
                <br />
                <span>Clearer choices.</span>
              </h2>
            </div>
            <Link href="/explore" className="round-link">
              View all stays <ArrowUpRight size={21} />
            </Link>
          </div>
          <Featured />
        </section>
      </Reveal>
      <Reveal>
        <section className="city-section container">
          <div className="section-heading">
            <div>
              <p className="eyebrow">02 / FIND YOUR CITY</p>
              <h2>Where to next?</h2>
            </div>
            <p className="section-aside">
              Choose the city.
              <br />
              We’ll help with the space.
            </p>
          </div>
          <div className="city-rows">
            {cities.map(([city, line], index) => (
              <Link href={`/explore?city=${city}`} className="city-row" key={city}>
                <span className="city-index">0{index + 1}</span>
                <h3>{city}</h3>
                <p>{line}</p>
                <span className="city-row-arrow">
                  <ArrowUpRight size={24} />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </Reveal>
      <Reveal>
        <section className="home-manifesto">
          <div className="container manifesto-layout">
            <div>
              <p className="eyebrow">03 / LESS GUESSWORK</p>
              <h2>
                A home is more
                <br />
                than <span>four walls.</span>
              </h2>
              <Link href="/how-it-works" className="round-link">
                The StayYaar approach <ArrowUpRight size={20} />
              </Link>
            </div>
            <div className="manifesto-facts">
              <article>
                <span>01</span>
                <div>
                  <h3>The price beyond the rent.</h3>
                  <p>
                    Maintenance, deposits and one-time fees, together. Unconfirmed utilities stay
                    clearly marked.
                  </p>
                </div>
              </article>
              <article>
                <span>02</span>
                <div>
                  <h3>The people. The shared space.</h3>
                  <p>
                    Bedroom occupancy, household size and everyday expectations. Useful facts with
                    privacy respected.
                  </p>
                </div>
              </article>
              <article>
                <span>03</span>
                <div>
                  <h3>A real conversation.</h3>
                  <p>
                    Ask questions. Arrange a visit. Check the space and terms before you commit.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>
      </Reveal>
      <section className="home-closing container">
        <div>
          <p className="eyebrow">
            <MapPin size={15} /> YOUR NEXT ADDRESS
          </p>
          <h2>
            Make room for
            <br />
            what’s next.
          </h2>
        </div>
        <Link href="/explore" className="closing-arrow" aria-label="Find a stay">
          <ArrowUpRight size={65} />
        </Link>
      </section>
    </main>
  );
}
