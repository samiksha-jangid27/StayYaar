'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Search,
  ArrowUpRight,
  SlidersHorizontal,
  LayoutGrid,
  Rows3,
  X,
  ArrowDown,
} from 'lucide-react';
import { STAY_TYPES, AMENITIES, CITIES } from '@stayyaar/domain';
import { api } from '@/lib/api';
import ListingCard from '@/components/listing-card';
import ListingSkeleton from '@/components/listing-skeleton';
import DiscoveryHeading from '@/components/discovery-heading';
function Results({ query, layout }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api
      .listings(Object.fromEntries(new URLSearchParams(query)), controller.signal)
      .then(setData)
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message);
      });
    return () => controller.abort();
  }, [query, attempt]);
  const router = useRouter();
  function page(value) {
    const p = new URLSearchParams(query);
    p.set('page', value);
    router.push(`/explore?${p}`);
  }
  if (error)
    return (
      <div className="error" role="alert">
        {error}{' '}
        <button
          type="button"
          className="button small outline"
          onClick={() => {
            setError('');
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>{' '}
        <Link href="/explore">Reset filters</Link>
      </div>
    );
  if (!data)
    return (
      <>
        <div className="results-heading" role="status">
          Finding the possibilities…
        </div>
        <div
          className={`listing-grid discovery-cards ${layout === 'list' ? 'listing-rows' : ''}`}
          aria-label="Loading results"
        >
          {[1, 2, 3, 4].map((n) => (
            <ListingSkeleton key={n} />
          ))}
        </div>
      </>
    );
  return (
    <>
      <div className="results-heading" role="status" aria-live="polite">
        <p>
          <strong>
            {data.total} {data.total === 1 ? 'stay' : 'stays'}
          </strong>{' '}
          with room for your next chapter
        </p>
        <p className="muted">A little closer to feeling at home.</p>
      </div>
      {data.listings.length ? (
        <div className={`listing-grid discovery-cards ${layout === 'list' ? 'listing-rows' : ''}`}>
          {data.listings.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>A little too specific?</h2>
          <p>No stays match these filters. Try a nearby city or a wider budget.</p>
          <Link className="button" href="/explore">
            See all stays
          </Link>
        </div>
      )}
      {data.pages > 1 && (
        <div className="pagination">
          <button
            className="button small outline"
            disabled={data.page <= 1}
            onClick={() => page(data.page - 1)}
          >
            Previous
          </button>
          <span>
            Page {data.page} of {data.pages}
          </span>
          <button
            className="button small outline"
            disabled={data.page >= data.pages}
            onClick={() => page(data.page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
export default function Explore() {
  const params = useSearchParams(),
    router = useRouter(),
    query = params.toString();
  const [filtersOpen, setFiltersOpen] = useState(false),
    [layout, setLayout] = useState('grid');
  const timer = useRef(null);
  const formRef = useRef(null);
  const submittedQueries = useRef(new Set());
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    // Keep the same inputs (and typing focus) after our own debounced URL updates.
    // Back/forward, pagination and external navigation still restore URL filter values.
    if (submittedQueries.current.delete(query)) return;
    clearTimeout(timer.current);
    submittedQueries.current.clear();
    const url = new URLSearchParams(query);
    for (const control of formRef.current?.elements || []) {
      if (!control.name) continue;
      if (control.type === 'checkbox')
        control.checked = (url.get(control.name) || '').split(',').includes(control.value);
      else control.value = url.get(control.name) || (control.name === 'sort' ? 'recommended' : '');
    }
  }, [query]);
  function searchForm(formElement, replace = false) {
    if (!formElement.checkValidity()) return;
    const form = new FormData(formElement),
      p = new URLSearchParams();
    for (const [k, v] of form) if (v && k !== 'amenities') p.set(k, v);
    const amenities = form.getAll('amenities');
    if (amenities.length) p.set('amenities', amenities.join(','));
    const nextQuery = p.toString();
    if (nextQuery === query) return;
    submittedQueries.current.add(nextQuery);
    if (submittedQueries.current.size > 20)
      submittedQueries.current.delete(submittedQueries.current.values().next().value);
    if (replace) router.replace(`/explore?${p}`, { scroll: false });
    else router.push(`/explore?${p}`);
  }
  function submit(e) {
    e.preventDefault();
    clearTimeout(timer.current);
    searchForm(e.currentTarget);
  }
  function debounce(e) {
    const form = e.currentTarget.form;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => searchForm(form, true), 400);
  }
  const active = Object.entries(Object.fromEntries(params)).filter(
    ([key, value]) => value && !['page', 'limit', 'sort'].includes(key),
  );
  function removeFilter(key) {
    const next = new URLSearchParams(query);
    next.delete(key);
    next.delete('page');
    router.push(`/explore?${next}`, { scroll: false });
  }
  const autoSubmit = () => formRef.current?.requestSubmit();
  return (
    <main id="main" className="container content-page discover-page">
      <DiscoveryHeading />
      <div className="city-tabs" aria-label="Explore a city">
        <Link href="/explore" aria-current={!params.get('city') ? 'page' : undefined}>
          Everywhere <ArrowUpRight size={14} />
        </Link>
        {CITIES.map((city) => {
          const p = new URLSearchParams(query);
          p.set('city', city);
          p.delete('page');
          return (
            <Link
              href={`/explore?${p}`}
              key={city}
              aria-current={params.get('city') === city ? 'page' : undefined}
            >
              {city}
            </Link>
          );
        })}
        <span>ROOMS FOR REAL LIFE.</span>
      </div>
      <div className="discovery-toolbar">
        <div className="discovery-query">
          <Search size={21} />
          <input
            form="stay-filters"
            name="q"
            aria-label="Search city, neighbourhood or landmark"
            placeholder="A city, a neighbourhood, a little possibility…"
            maxLength={100}
            defaultValue={params.get('q') || ''}
            onChange={debounce}
          />
          <kbd aria-hidden="true">↵</kbd>
        </div>
        <button
          type="button"
          className="filter-toggle button outline small"
          aria-expanded={filtersOpen}
          aria-controls="stay-filters"
          onClick={() => setFiltersOpen(!filtersOpen)}
        >
          <SlidersHorizontal size={17} /> Filters
        </button>
        <div className="view-switch" aria-label="Result layout">
          <button
            type="button"
            aria-label="Grid view"
            aria-pressed={layout === 'grid'}
            onClick={() => setLayout('grid')}
          >
            <LayoutGrid size={18} />
          </button>
          <button
            type="button"
            aria-label="List view"
            aria-pressed={layout === 'list'}
            onClick={() => setLayout('list')}
          >
            <Rows3 size={18} />
          </button>
        </div>
      </div>
      <div className="discover-layout">
        <aside className={`filter-column ${filtersOpen ? 'filters-open' : ''}`}>
          <form id="stay-filters" ref={formRef} onSubmit={submit} className="filters">
            <div className="filter-title">
              <span>
                <SlidersHorizontal size={16} /> MAKE IT YOURS
              </span>
              <Link href="/explore">Reset</Link>
            </div>
            {params.get('limit') && (
              <input type="hidden" name="limit" value={params.get('limit')} />
            )}
            <div className="filter-grid">
              <label className="field">
                Your city
                <select name="city" defaultValue={params.get('city') || ''} onChange={autoSubmit}>
                  <option value="">Every city</option>
                  {CITIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                A place that feels like
                <select name="type" defaultValue={params.get('type') || ''} onChange={autoSubmit}>
                  <option value="">Every kind of stay</option>
                  {STAY_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                Monthly budget, up to
                <input
                  name="maxRent"
                  type="number"
                  min="1"
                  max="10000000"
                  placeholder="₹ No upper limit"
                  defaultValue={params.get('maxRent') || ''}
                  onChange={debounce}
                />
                <small>Rent + maintenance. Utilities may be extra.</small>
              </label>
            </div>
            <details className="filter-extra">
              <summary>
                A few practical things <span>+</span>
              </summary>
              <div className="filter-grid">
                <label className="field">
                  Move-in date
                  <input name="moveIn" type="date" defaultValue={params.get('moveIn') || ''} />
                </label>
                <label className="field">
                  Stay length, in months
                  <input
                    name="months"
                    type="number"
                    min="1"
                    max="36"
                    placeholder="A little flexible"
                    defaultValue={params.get('months') || ''}
                  />
                </label>
              </div>
            </details>
            <fieldset className="amenity-filters">
              <legend>The everyday essentials</legend>
              <div className="checkbox-row">
                {AMENITIES.map((a) => (
                  <label key={a} className="checkbox-label">
                    <input
                      name="amenities"
                      value={a}
                      type="checkbox"
                      defaultChecked={(params.get('amenities') || '').split(',').includes(a)}
                      onChange={debounce}
                    />
                    {a}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="field sort-field">
              Sort the possibilities
              <select
                name="sort"
                defaultValue={params.get('sort') || 'recommended'}
                onChange={autoSubmit}
              >
                <option value="recommended">Recently added</option>
                <option value="price-asc">Monthly cost: low to high</option>
                <option value="price-desc">Monthly cost: high to low</option>
              </select>
            </label>
            <button className="button filter-submit" type="submit">
              Find my place <ArrowUpRight size={18} />
            </button>
            <p className="filter-fine-print">Good decisions start with clear details.</p>
          </form>
          <div className="search-side-note">
            <span aria-hidden="true">↳</span>
            <p>
              Save a few.
              <br />
              Compare the details.
              <br />
              <em>Take your time.</em>
            </p>
            <Link href="/compare">
              Your comparison <ArrowUpRight size={15} />
            </Link>
          </div>
        </aside>
        <section className="results-column" aria-label="Available stays">
          <div className="search-context">
            <p>
              <span className="live-dot" /> {params.get('city') || 'ALL NEIGHBOURHOODS'}
            </p>
            <span>
              KNOWN MONTHLY PRICES <ArrowDown size={12} />
            </span>
          </div>
          {active.length > 0 && (
            <div className="applied-filters" aria-label="Applied filters">
              {active.map(([key, value]) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => removeFilter(key)}
                  aria-label={`Remove ${key} filter: ${value}`}
                >
                  <span>
                    {key === 'maxRent'
                      ? `Up to ₹${Number(value).toLocaleString('en-IN')}`
                      : key === 'months'
                        ? `${value} months`
                        : value}
                  </span>
                  <X size={13} />
                </button>
              ))}
            </div>
          )}
          <Results key={`results:${query}`} query={query} layout={layout} />
        </section>
      </div>
    </main>
  );
}
