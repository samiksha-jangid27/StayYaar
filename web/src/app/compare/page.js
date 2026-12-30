'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useStay } from '@/components/providers';
import { api } from '@/lib/api';
import { money, monthlyTotal, moveInTotal } from '@stayyaar/domain';
import PropertyImage from '@/components/property-image';
function Table({ ids }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all(
      ids.split(',').map((id) =>
        api
          .listing(id)
          .then((r) => r.listing)
          .catch(() => null),
      ),
    ).then((r) => {
      if (active) setData(r);
    });
    return () => {
      active = false;
    };
  }, [ids]);
  const { toggleCompare } = useStay();
  if (!data) return <p>Setting your stays side by side…</p>;
  const rows = [
    ['Known monthly cost', (l) => money(monthlyTotal(l))],
    ['Base rent', (l) => money(l.rent)],
    ['Maintenance', (l) => money(l.maintenance)],
    ['Utilities', (l) => l.utilities],
    ['Deposit', (l) => money(l.deposit)],
    ['One-time fees', (l) => money(l.oneTimeFee)],
    ['Known move-in amount', (l) => money(moveInTotal(l))],
    ['Bedroom sharing', (l) => `${l.bedroomOccupants} in the bedroom`],
    ['Household', (l) => `${l.householdSize} total residents · ${l.bathrooms} bathrooms`],
    ['Minimum stay', (l) => `${l.minStayMonths} months`],
    ['Notice period', (l) => `${l.noticeDays} days`],
    ['Available from', (l) => l.availableFrom],
    ['Amenities', (l) => l.amenities.join(', ')],
  ];
  return (
    <div className="comparison-scroll">
      <table className="comparison-table">
        <thead>
          <tr>
            <th scope="col">The things that matter</th>
            {data.map((l, i) => (
              <th scope="col" key={ids.split(',')[i]}>
                {l ? (
                  <>
                    <div className="comparison-photo">
                      <PropertyImage src={l.photos[0]} alt="" sizes="350px" />
                    </div>
                    <h3>
                      <Link href={`/stays/${l.id}`}>{l.title}</Link>
                    </h3>
                    <p className="muted">
                      {l.locality}, {l.city}
                    </p>
                  </>
                ) : (
                  <p>This stay is no longer available.</p>
                )}
                <button onClick={() => toggleCompare(ids.split(',')[i])}>
                  Remove from comparison
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {data.map((l, i) => (
                <td key={i}>{l ? value(l) : 'Unavailable'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default function Compare() {
  const { compare } = useStay();
  return (
    <main id="main" className="container content-page">
      <div className="page-header">
        <p className="eyebrow">SIDE BY SIDE. A LITTLE CLEARER.</p>
        <h1>
          Which one feels <em>like you?</em>
        </h1>
        <p>
          Compare up to three stays. Unknown and metered utilities are additional to the known
          totals.
        </p>
      </div>
      {compare.length ? (
        <Table key={compare.join(',')} ids={compare.join(',')} />
      ) : (
        <div className="empty-state">
          <h2>Room to compare.</h2>
          <p>Use the plus button on a stay to add it here.</p>
          <Link href="/explore" className="button">
            Explore stays
          </Link>
        </div>
      )}
    </main>
  );
}
