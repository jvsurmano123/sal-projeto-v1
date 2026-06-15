import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * DashboardSkeleton — Skeleton shadcn espelhando o layout real do Dashboard.
 *
 * Estrutura: header → stat cards (3) → main grid (2 colunas).
 * Usado como loading state enquanto dados são carregados.
 */
export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-6 p-4 md:p-6">
    {/* Header skeleton */}
    <div className="space-y-3">
      <Skeleton className="h-5 w-28 rounded-none" /> {/* badge */}
      <Skeleton className="h-8 w-64" /> {/* title */}
      <Skeleton className="h-4 w-96 max-w-full" /> {/* subtitle */}
    </div>

    {/* StatCards skeleton */}
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {[1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-36 w-full rounded-none" />
      ))}
    </div>

    {/* Main grid skeleton */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Skeleton className="h-64 w-full rounded-none" /> {/* QuickActions */}
      <Skeleton className="h-64 w-full rounded-none" /> {/* Insights */}
    </div>
  </div>
);
