import Link from 'next/link';
import {
  ArrowUpRight,
  ArrowDown,
  ReceiptText,
  Users,
  DoorOpen,
  MapPin,
  MoveUpRight,
} from 'lucide-react';
import SearchBar from '@/components/search-bar';
import Featured from '@/components/featured';
import RoomViewer from '@/components/room/room-viewer';
import Reveal from '@/components/reveal';
const cities = [
  ['Bengaluru', 'For the next big move.', '01'],
  ['Pune', 'A little more your pace.', '02'],
  ['Delhi', 'Make the city your own.', '03'],
  ['Jaipur', 'A warmer kind of welcome.', '04'],
];
export default function Home() {
  return (
    <main id="main" className="home-editorial">
      <section className="home-hero container">
        <div className="hero-editorial-copy">
          <p className="eyebrow">
            <span className="live-dot" /> A NEW CITY. A LITTLE BELONGING.
          </p>
          <h1>
            Life moves.
            <br />
            Find your
            <br />
            <em>kind of place.</em>
            <span className="headline-dot" aria-hidden="true">
              ✳
            </span>
          </h1>
          <p className="hero-intro">
            For the first job, the fresh start, the “just for a while”. Find a room that makes space
            for <strong>you.</strong>
          </p>
          <a href="#find-your-place" className="hero-discover-link">
            Find your place <ArrowUpRight size={17} />
          </a>
          <div className="hero-footnote">
            <span className="mini-key" aria-hidden="true">
              ↳
            </span>
            <p>
              Rooms. People. The whole picture.
              <br />
              <strong>That’s the StayYaar way.</strong>
            </p>
          </div>
        </div>
        <div className="hero-world">
          <span className="world-orbit-label">YOUR NEXT CHAPTER, IN MINIATURE</span>
          <RoomViewer interactiveChoice />
          <span className="world-coordinate" aria-hidden="true">
            A PLACE TO BEGIN / EST. 2026
          </span>
        </div>
        <div className="home-search-wrap" id="find-your-place">
          <div className="search-caption">
            <span>LET’S FIND YOUR LITTLE CORNER.</span>
            <ArrowDown size={16} />
          </div>
          <SearchBar />
          <div className="search-suggestions">
            <span>Try a neighbourhood</span>
            <Link href="/explore?q=Indiranagar">
              Indiranagar <ArrowUpRight size={12} />
            </Link>
            <Link href="/explore?q=Viman%20Nagar">
              Viman Nagar <ArrowUpRight size={12} />
            </Link>
            <Link href="/explore?maxRent=10000">
              Under ₹10k <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>
      </section>
      <div className="chapter-ribbon" aria-label="Stays for every chapter">
        <span>A room of your own.</span>
        <i>✳</i>
        <span>A city to grow into.</span>
        <i>✳</i>
        <span>A little less guesswork.</span>
        <i>✳</i>
        <span>A lot more yaar.</span>
        <i>✳</i>
      </div>
      <Reveal>
        <section className="section container home-stays" id="open-doors">
          <div className="section-heading">
            <div>
              <p className="eyebrow">01 / OPEN DOORS</p>
              <h2>
                Somewhere new.
                <br />
                <em>Something that feels like you.</em>
              </h2>
            </div>
            <Link href="/explore" className="round-link">
              Meet the possibilities{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
          </div>
          <Featured />
        </section>
      </Reveal>
      <Reveal>
        <section className="city-section container">
          <div className="section-heading">
            <div>
              <p className="eyebrow">02 / PICK YOUR NEXT CHAPTER</p>
              <h2>
                Big city energy.
                <br />
                <em>Your own little corner.</em>
              </h2>
            </div>
            <p className="section-aside">
              You bring the plans.
              <br />
              We’ll help with the place.
            </p>
          </div>
          <div className="city-grid">
            {cities.map(([city, line, index]) => (
              <Link key={city} className={`city-card city-${index}`} href={`/explore?city=${city}`}>
                <span className="city-number">/ {index}</span>
                <div className="city-architecture" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <i />
                </div>
                <div className="city-card-title">
                  <div>
                    <h3>{city}</h3>
                    <p>{line}</p>
                  </div>
                  <ArrowUpRight size={22} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </Reveal>
      <Reveal>
        <section className="clarity-section container">
          <div className="clarity-heading">
            <p className="eyebrow">03 / CLEAR FROM THE START</p>
            <h2>
              A beautiful room
              <br />
              is just <em>the beginning.</em>
            </h2>
            <p>
              The real feeling of home is in the everyday details. We bring them out into the open.
            </p>
            <Link href="/how-it-works" className="round-link">
              A little more about us{' '}
              <span>
                <ArrowUpRight size={22} />
              </span>
            </Link>
          </div>
          <div className="clarity-cards">
            <article>
              <span className="clarity-icon">
                <ReceiptText size={25} />
              </span>
              <span className="clarity-number">01</span>
              <h3>
                The whole
                <br />
                monthly picture.
              </h3>
              <p>
                Rent, maintenance, deposits and one-time fees. Unknown utility costs stay visibly
                unknown.
              </p>
              <span className="clarity-note">FEWER SURPRISES. MORE CLARITY.</span>
            </article>
            <article>
              <span className="clarity-icon">
                <Users size={25} />
              </span>
              <span className="clarity-number">02</span>
              <h3>
                Who shares
                <br />
                your everyday?
              </h3>
              <p>
                People per bedroom, household size and shared spaces. Useful details, with
                everyone’s privacy respected.
              </p>
              <span className="clarity-note">YOUR SPACE. YOUR RHYTHM.</span>
            </article>
            <article>
              <span className="clarity-icon">
                <DoorOpen size={25} />
              </span>
              <span className="clarity-number">03</span>
              <h3>
                A conversation.
                <br />
                Then a decision.
              </h3>
              <p>
                Ask the questions. Arrange a visit. Check the details before you make a commitment.
              </p>
              <span className="clarity-note">AN ENQUIRY IS A START, NOT A BOOKING.</span>
            </article>
          </div>
        </section>
      </Reveal>
      <Reveal>
        <section className="closing-section container">
          <div className="closing-stamp" aria-hidden="true">
            <MapPin size={30} />
            <span>
              YOU
              <br />
              BELONG
              <br />
              SOMEWHERE.
            </span>
          </div>
          <p className="eyebrow">THERE’S A LITTLE SPACE FOR EVERYONE.</p>
          <h2>
            Your next chapter
            <br />
            needs <em>an address.</em>
          </h2>
          <Link href="/explore" className="button">
            Let’s find yours <MoveUpRight size={19} />
          </Link>
          <p className="closing-postscript">Find your stay, yaar.</p>
        </section>
      </Reveal>
    </main>
  );
}
