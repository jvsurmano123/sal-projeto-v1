import { useState, useCallback } from 'react';
import type { Lot, Pasture } from '@/types';

export function useLotFilters() {
  const [selectedRetiroId, setSelectedRetiroId] = useState<string>('');
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [filterEndDate, setFilterEndDate] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);

  const applyFilters = useCallback(
    (lots: Lot[], pastures: Pasture[]): Lot[] => {
      return lots.filter((lot) => {
        // Filtro por Retiro
        if (selectedRetiroId) {
          const pasture = pastures.find((p) => p.id === lot.pasture_id);
          if (pasture?.retiro_id !== selectedRetiroId) return false;
        }

        // Filtro por Data de Criação
        if (lot.created_at) {
          const lotDate = new Date(lot.created_at);
          lotDate.setHours(0, 0, 0, 0);

          if (filterStartDate) {
            const start = new Date(filterStartDate);
            start.setHours(0, 0, 0, 0);
            if (lotDate < start) return false;
          }

          if (filterEndDate) {
            const end = new Date(filterEndDate);
            end.setHours(0, 0, 0, 0);
            if (lotDate > end) return false;
          }
        }

        return true;
      });
    },
    [selectedRetiroId, filterStartDate, filterEndDate]
  );

  const clearFilters = useCallback(() => {
    setSelectedRetiroId('');
    setFilterStartDate('');
    setFilterEndDate('');
  }, []);

  const toggleFilters = useCallback(() => {
    setShowFilters((prev) => !prev);
  }, []);

  return {
    selectedRetiroId,
    setSelectedRetiroId,
    filterStartDate,
    setFilterStartDate,
    filterEndDate,
    setFilterEndDate,
    showFilters,
    toggleFilters,
    applyFilters,
    clearFilters,
  };
}
