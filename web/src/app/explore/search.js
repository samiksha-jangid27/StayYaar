'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { STAY_TYPES, AMENITIES, CITIES } from '@stayyaar/domain';
import { api } from '@/lib/api';
import ListingCard from '@/components/listing-card';
function Results({ query }) {
  const [data, setData] = useState(null),
    [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api
      .listings(Object.fromEntries(new URLSearchParams(query)), controller.signal)
      .then(setData)
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message);
      });
    return () => controller.abort();
  }, [query]);
  const router = useRouter();
  function page(value) {
    const p = new URLSearchParams(query);
    p.set('page', value);
    router.push(`/explore?${p}`);
  }
  if (error)
    return (
      <div className="error" role="alert">
        {error} <Link href="/explore">Reset filters</Link>
      </div>
    );
  if (!data)
    return (
      <div className="listing-grid" aria-label="Loading results">
        {[1, 2, 3].map((n) => (
          <div key={n} className="skeleton" />
        ))}
      </div>
    );
  return (
    <>
      <div className="results-heading">
        <p>
          <strong>
            {data.total} {data.total === 1 ? 'stay' : 'stays'}
          </strong>{' '}
          with room for your next chapter
        </p>
        <p className="muted">Prices show known monthly costs.</p>
      </div>
      {data.listings.length ? (
        <div className="listing-grid">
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
  return (
    <main id="main" className="container content-page">
      <div className="page-header">
        <p className="eyebrow">YOUR NEIGHBOURHOOD IS OUT THERE</p>
        <h1>
          Find a place.
          <br />
          <em>Feel at home.</em>
        </h1>
        <p>
          A short stay, a shared space, or a corner that’s all yours. Start with what matters to
          you.
        </p>
      </div>
      <form ref={formRef} onSubmit={submit} className="filters">
        <div className="filter-grid">
          <label className="field">
            Where would you like to live?
            <input
              name="q"
              onChange={debounce}
              placeholder="City, locality, or landmark"
              defaultValue={params.get('q') || ''}
            />
          </label>
          <label className="field">
            City
            <select name="city" defaultValue={params.get('city') || ''}>
              <option value="">Every city</option>
              {CITIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Kind of stay
            <select name="type" defaultValue={params.get('type') || ''}>
              <option value="">All stays</option>
              {STAY_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Monthly budget (₹)
            <input
              name="maxRent"
              type="number"
              min="1"
              max="10000000"
              placeholder="No maximum"
              defaultValue={params.get('maxRent') || ''}
            />
          </label>
        </div>
        <details className="filter-extra">
          <summary>A few more things that matter</summary>
          <div className="filter-grid">
            <label className="field">
              Move-in date
              <input name="moveIn" type="date" defaultValue={params.get('moveIn') || ''} />
            </label>
            <label className="field">
              Stay length (months)
              <input
                name="months"
                type="number"
                min="1"
                max="36"
                defaultValue={params.get('months') || ''}
                placeholder="Flexible"
              />
            </label>
          </div>
          <div className="checkbox-row">
            {AMENITIES.map((a) => (
              <label key={a} className="checkbox-label">
                <input
                  name="amenities"
                  value={a}
                  type="checkbox"
                  defaultChecked={(params.get('amenities') || '').split(',').includes(a)}
                />
                {a}
              </label>
            ))}
          </div>
        </details>
        <div className="filter-actions">
          <label className="field">
            Sort by
            <select name="sort" defaultValue={params.get('sort') || 'recommended'}>
              <option value="recommended">Recently added</option>
              <option value="price-asc">Monthly cost: low to high</option>
              <option value="price-desc">Monthly cost: high to low</option>
            </select>
          </label>
          <div className="inline-actions">
            <Link className="text-link" href="/explore">
              Clear filters
            </Link>
            <button className="button" type="submit">
              <Search size={18} /> Find my stay
            </button>
          </div>
        </div>
      </form>
      <Results key={`results:${query}`} query={query} />
    </main>
  );
}
