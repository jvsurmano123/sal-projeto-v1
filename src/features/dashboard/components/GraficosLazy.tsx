import React, { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import type { ConsumptionChart as ConsumptionChartReal } from './ConsumptionChart';
import type { PlanVsActualChart as PlanVsActualChartReal } from './PlanVsActualChart';

// Recharts (~320 kB) sai do bundle inicial (issue #8): os gráficos carregam depois do resto da tela.
const Consumo = React.lazy(() => import('./ConsumptionChart').then((m) => ({ default: m.ConsumptionChart })));
const PlanoVsReal = React.lazy(() => import('./PlanVsActualChart').then((m) => ({ default: m.PlanVsActualChart })));

const esqueleto = <Skeleton className="h-[320px] w-full" aria-label="Carregando gráfico" />;

export const ConsumptionChart: React.FC<React.ComponentProps<typeof ConsumptionChartReal>> = (props) => (
  <Suspense fallback={esqueleto}>
    <Consumo {...props} />
  </Suspense>
);

export const PlanVsActualChart: React.FC<React.ComponentProps<typeof PlanVsActualChartReal>> = (props) => (
  <Suspense fallback={esqueleto}>
    <PlanoVsReal {...props} />
  </Suspense>
);
