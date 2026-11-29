import Link from "next/link";
import Image from "next/image";
import { Sparkles, ReceiptText, Users, Coffee, DoorOpen } from "lucide-react";
import SearchBar from "@/components/search-bar";
import Featured from "@/components/featured";
export default function Home() {
  return (
    <main id="main">
      <section className="hero container">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="tiny-sun">✳</span> NEW CITY. YOUR KIND OF HOME.
          </p>
          <h1>
            Find your
            <br />
            stay, <em>yaar!</em>
          </h1>
          <p className="hero-description">
            A room for your routine.
            <br />
            People you can get to know.
            <br />
            <span>A little more clarity. A lot more belonging.</span>
          </p>
          <div className="hero-note">
            <span className="hand-line" /> For the next chapter of your life.
          </div>
        </div>
        <div className="hero-art">
          <span className="sun-shape" />
          <div className="door-frame">
            <Image
              src="/images/open-door.jpg"
              alt="A cobalt-blue doorway opening into a sunny, welcoming room. Concept illustration."
              fill
              priority
              sizes="(max-width: 700px) 90vw, 45vw"
            />
            <span className="door-panel left" />
            <span className="door-panel right" />
          </div>
          <div className="floating-note">
            <Coffee size={22} />
            <span>
              New address.
              <br />
              <strong>Same you.</strong>
            </span>
          </div>
          <span className="art-caption">MAKE YOURSELF AT HOME.</span>
          <Sparkles className="hero-spark" size={42} />
        </div>
        <SearchBar />
      </section>
      <div className="welcome-strip">
        <p>For the first job.</p>
        <span>✳</span>
        <p>For the semester.</p>
        <span>✳</span>
        <p>For a little while.</p>
        <span>✳</span>
        <p>For your next beginning.</p>
      </div>
      <section className="section container">
        <div className="section-heading">
          <div>
            <p className="eyebrow">ROOMS WITH ROOM FOR YOU</p>
            <h2>
              Good places. <em>Fresh starts.</em>
            </h2>
          </div>
          <Link href="/explore" className="text-link">
            Explore all stays
          </Link>
        </div>
        <Featured />
      </section>
      <section className="transparency container">
        <div>
          <p className="eyebrow">NO GUESSWORK IN YOUR NEXT CHAPTER</p>
          <h2>
            Know the place.
            <br />
            <em>Before you call it home.</em>
          </h2>
          <p>
            Beautiful photos are a start. The everyday details are what make a
            place yours.
          </p>
          <Link href="/how-it-works" className="button">
            Meet the StayYaar way
          </Link>
        </div>
        <div className="transparency-items">
          <article>
            <ReceiptText />
            <div>
              <h3>The real monthly picture</h3>
              <p>
                Rent, maintenance, deposit and one-time fees. Variable or
                unknown utility costs stay clearly marked.
              </p>
            </div>
          </article>
          <article>
            <Users />
            <div>
              <h3>Who shares your space?</h3>
              <p>
                Same-room roommates and other housemates, shown separately. No
                private resident details on display.
              </p>
            </div>
          </article>
          <article>
            <DoorOpen />
            <div>
              <h3>A conversation before a commitment</h3>
              <p>
                Ask the owner, arrange a visit, and check the details. An
                enquiry is a conversation, never a booking.
              </p>
            </div>
          </article>
        </div>
      </section>
      <section className="owner-banner container">
        <div>
          <p className="eyebrow">HAVE A LITTLE SPACE TO SHARE?</p>
          <h2>
            Someone’s fresh start
            <br />
            could begin <em>at your door.</em>
          </h2>
        </div>
        <Link href="/dashboard" className="button light">
          List your space
        </Link>
      </section>
    </main>
  );
}
