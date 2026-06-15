import React from 'react';
import { Card, CardContent } from '@/components/ui/card';

interface RouteProgressProps {
  completedCount: number;
  totalCount: number;
}

export const RouteProgress: React.FC<RouteProgressProps> = ({
  completedCount,
  totalCount,
}) => {
  const percentage =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <Card className="mb-6 border-border bg-card">
      <CardContent className="p-4">
        <div className="mb-2 flex items-center justify-between text-[0.7rem] font-bold uppercase tracking-wider">
          <span className="text-muted-foreground">Progresso da Rota</span>
          <span className="text-signal">{percentage}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-none bg-secondary">
          <div
            className="h-full rounded-none bg-signal transition-all duration-500 ease-out"
            style={{ width: `${percentage}%` }}
          />
        </div>
        <p className="mt-2 text-center text-[0.65rem] font-bold text-muted-foreground">
          {completedCount}/{totalCount} concluídos
        </p>
      </CardContent>
    </Card>
  );
};
