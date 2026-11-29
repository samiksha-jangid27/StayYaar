import { Suspense } from 'react';
import Explore from './search';
export const metadata = { title: 'Find your stay' };
export default function Page() {
  return (
    <Suspense
      fallback={
        <main id="main" className="container content-page">
          <p>Opening the neighbourhood…</p>
        </main>
      }
    >
      <Explore />
    </Suspense>
  );
}
