import React from 'react';
import { PastureCard } from './PastureCard';
import { Layers, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import type { Lot, Pasture, Retiro } from '@/types';

interface PastureListProps {
  pastures: Pasture[];
  retiros: Retiro[];
  lots: Lot[];
  reservoirsByPasture: (pastureId: string) => number;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectPasture: (pasture: Pasture) => void;
  totalPastures: number;
  selectedRetiro: string;
  searchQuery: string;
  onClearSearch: () => void;
}

export const PastureList: React.FC<PastureListProps> = ({
  pastures,
  retiros,
  lots,
  reservoirsByPasture,
  selectedIds,
  onToggleSelect,
  onSelectPasture,
  totalPastures,
  selectedRetiro,
  searchQuery,
  onClearSearch,
}) => {
  if (totalPastures === 0) {
    return (
      <div className="py-12 px-6 text-center text-muted-foreground">
        <Layers size={32} className="mx-auto mb-2 opacity-40" />
        <p className="text-sm">
          {selectedRetiro ? (
            'Nenhum pasto neste retiro.'
          ) : (
            <>
              Nenhum pasto cadastrado. Use{' '}
              <Link
                to="/pastos/importacao"
                className="text-[#c9e265] font-bold hover:underline"
              >
                importação KML
              </Link>{' '}
              ou{' '}
              <Link
                to="/pastos/cadastro"
                className="text-[#c9e265] font-bold hover:underline"
              >
                cadastro manual
              </Link>
              .
            </>
          )}
        </p>
      </div>
    );
  }

  if (pastures.length === 0) {
    return (
      <div className="py-12 px-6 text-center text-muted-foreground">
        <Search size={32} className="mx-auto mb-2 opacity-40" />
        <p className="text-sm">
          Nenhum pasto corresponde à busca &quot;{searchQuery.trim()}&quot;.
        </p>
        <Button
          variant="link"
          size="sm"
          className="mt-3 text-[#c9e265] font-bold"
          onClick={onClearSearch}
        >
          Limpar busca
        </Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4">
      {pastures.map((p) => {
        const retiro = retiros.find((r) => r.id === p.retiro_id);
        const lot = lots.find((l) => l.pasture_id === p.id);
        return (
          <PastureCard
            key={p.id}
            pasture={p}
            retiroName={retiro?.name || '—'}
            lot={lot}
            reservoirCount={reservoirsByPasture(p.id)}
            isSelected={selectedIds.has(p.id)}
            onSelect={() => onSelectPasture(p)}
            onToggleSelect={() => onToggleSelect(p.id)}
          />
        );
      })}
    </div>
  );
};
