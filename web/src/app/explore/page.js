import { Suspense } from 'react';
import Explore from './search';
import DiscoveryLoading from '@/components/discovery-loading';
export const metadata = { title: 'Find your stay' };
export default function Page() {
  return (
    <Suspense fallback={<DiscoveryLoading />}>
      <Explore />
    </Suspense>
  );
}
