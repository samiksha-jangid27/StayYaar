'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import ListingCard from './listing-card';
import ListingSkeleton from './listing-skeleton';
export default function Featured() {
  const [data, setData] = useState(null),
    [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api
      .listings({ limit: 3 }, controller.signal)
      .then(setData)
      .catch((error) => {
        if (error.name !== 'AbortError')
          setError('We couldn’t load the stays. Please refresh to try again.');
      });
    return () => controller.abort();
  }, []);
  if (error)
    return (
      <div className="empty-state" role="alert">
        {error}
      </div>
    );
  if (!data)
    return (
      <div className="listing-grid" aria-label="Loading stays">
        {[1, 2, 3].map((i) => (
          <ListingSkeleton key={i} />
        ))}
      </div>
    );
  if (!data.listings.length)
    return (
      <div className="empty-state">
        The neighbourhood is getting ready. New stays will appear here.
      </div>
    );
  return (
    <div className="listing-grid">
      {data.listings.map((listing) => (
        <ListingCard key={listing.id} listing={listing} />
      ))}
    </div>
  );
}
