import React, { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import type { PastureMap as PastureMapReal } from './PastureMap';

// Leaflet (~150 kB) só é baixado quando o mapa vai aparecer (issue #8). O chunk entra no
// precache do service worker, então o mapa continua abrindo offline.
const Carregado = React.lazy(() => import('./PastureMap').then((m) => ({ default: m.PastureMap })));

type Props = React.ComponentProps<typeof PastureMapReal>;

export const PastureMapLazy: React.FC<Props> = (props) => (
  <Suspense fallback={<Skeleton className="h-[400px] w-full" aria-label="Carregando mapa" />}>
    <Carregado {...props} />
  </Suspense>
);
