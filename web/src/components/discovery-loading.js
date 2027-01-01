import Link from 'next/link';
import { CITIES } from '@stayyaar/domain';
import DiscoveryHeading from './discovery-heading';
import ListingSkeleton from './listing-skeleton';
export default function DiscoveryLoading() {
  return (
    <main
      id="main"
      className="container content-page discover-page discovery-loading"
      aria-busy="true"
      aria-label="Loading discovery"
    >
      <DiscoveryHeading />
      <div className="city-tabs">
        <Link href="/explore" aria-current="page">
          Everywhere ↗
        </Link>
        {CITIES.map((city) => (
          <Link key={city} href={`/explore?city=${city}`}>
            {city}
          </Link>
        ))}
      </div>
      <div className="discovery-toolbar">
        <div className="discovery-query">
          <span className="muted">A city, a neighbourhood, a little possibility…</span>
        </div>
        <div className="skeleton loading-view-switch" />
      </div>
      <div className="discover-layout">
        <aside className="filter-column">
          <div className="skeleton" />
        </aside>
        <section className="results-column">
          <div className="search-context">
            <p>ALL NEIGHBOURHOODS</p>
          </div>
          <div className="results-heading" role="status">
            Opening the neighbourhood…
          </div>
          <div className="listing-grid">
            <ListingSkeleton />
            <ListingSkeleton />
          </div>
        </section>
      </div>
    </main>
  );
}
