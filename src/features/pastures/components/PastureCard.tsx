import React from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import type { Lot, Pasture } from '@/types';
import { Pencil } from 'lucide-react';

interface PastureCardProps {
  pasture: Pasture;
  retiroName: string;
  lot?: Lot;
  reservoirCount: number;
  isSelected: boolean;
  onSelect: () => void;
  onToggleSelect: () => void;
}

export const PastureCard: React.FC<PastureCardProps> = ({
  pasture,
  retiroName,
  lot,
  reservoirCount,
  isSelected,
  onSelect,
  onToggleSelect,
}) => {
  return (
    <Card
      className={cn(
        'p-4 cursor-pointer transition-colors hover:bg-accent/50',
        isSelected && 'ring-2 ring-[#c9e265]'
      )}
      role="button"
      tabIndex={0}
      aria-label={`Editar pasto ${pasture.name}`}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="flex justify-between items-start gap-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <Checkbox
              checked={isSelected}
              onCheckedChange={onToggleSelect}
              aria-label={`Selecionar pasto ${pasture.name} para exclusão em lote`}
            />
          </div>
          <div className="h-2 w-2 rounded-full bg-[#c9e265] shrink-0" />
          <span className="font-bold text-sm text-foreground break-words">
            {pasture.name}
          </span>
        </div>
        <Pencil
          size={15}
          className="text-muted-foreground opacity-70 shrink-0"
          aria-hidden
        />
      </div>

      <dl className="grid grid-cols-2 gap-x-3.5 gap-y-3 text-xs">
        <div>
          <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Retiro
          </dt>
          <dd className="m-0">
            <Badge variant="secondary">{retiroName || '—'}</Badge>
          </dd>
        </div>
        <div>
          <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Cap. (UA)
          </dt>
          <dd className="m-0 font-semibold text-foreground text-sm">
            {pasture.capacity ? `${pasture.capacity} UA` : (
              <span className="text-muted-foreground font-medium">—</span>
            )}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Lote associado
          </dt>
          <dd className="m-0">
            {lot ? (
              <span className="text-sm font-semibold text-[#c9e265]">
                {lot.name} ({lot.animal_count} cab.)
              </span>
            ) : (
              <span className="text-muted-foreground text-sm">Sem lote</span>
            )}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Cochos
          </dt>
          <dd className="m-0">
            {reservoirCount > 0 ? (
              <span className="text-xs font-semibold text-muted-foreground">
                {reservoirCount} cocho(s)
              </span>
            ) : (
              <span className="text-muted-foreground text-sm">—</span>
            )}
          </dd>
        </div>
      </dl>
    </Card>
  );
};
