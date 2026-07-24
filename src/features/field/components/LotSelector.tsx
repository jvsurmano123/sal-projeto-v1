import React from 'react';
import { CheckCircle2, BarChart3 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { Lot, Pasture } from '@/types';

interface LotSelectorProps {
  lots: Lot[];
  pastures: Pasture[];
  completedLotIds: Set<string>;
  onSelect: (lot: Lot) => void;
  getLotTarget: (lot: Lot) => { bags: number; kg: number };
}

export const LotSelector: React.FC<LotSelectorProps> = ({
  lots = [],
  pastures = [],
  completedLotIds,
  onSelect,
  getLotTarget,
}) => {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {lots.map((l) => {
        const target = getLotTarget(l);
        const isDone = completedLotIds.has(l.id);
        const pasture = pastures.find((p) => p.id === l.pasture_id);

        return (
          <Card
            key={l.id}
            className={`cursor-pointer border transition-all active:scale-[0.97] ${
              isDone
                ? 'border-success/50 bg-success/5 opacity-60'
                : 'border-border bg-card hover:border-primary/40'
            }`}
            onClick={() => !isDone && onSelect(l)}
          >
            <CardContent className="flex flex-col items-center gap-2 p-4 text-center">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-none border ${
                  isDone
                    ? 'border-success/30 bg-success/10'
                    : 'border-border bg-secondary'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 size={24} className="text-success" />
                ) : (
                  <BarChart3 size={24} className="text-muted-foreground" />
                )}
              </div>

              <div>
                <p className="text-base font-extrabold">
                  {pasture?.name || 'Pasto'}
                </p>
                <p className="text-[0.65rem] font-bold uppercase text-muted-foreground">
                  {l.name}
                </p>
              </div>

              <p
                className={`text-[0.6rem] font-extrabold uppercase tracking-wider ${
                  isDone ? 'text-success' : 'text-muted-foreground'
                }`}
              >
                {isDone ? 'Carga Concluída' : `${target.bags} Sacos`}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};
