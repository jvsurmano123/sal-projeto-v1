import { useState, useCallback } from 'react';
import { diaLocalDe } from '../utils/dataLocal';
import type { Lot, Pasture } from '@/types';

/**
 * Filtra lotes por retiro e por dia de cadastro.
 *
 * O período compara dias locais no formato AAAA-MM-DD (texto), sem passar por
 * `new Date('AAAA-MM-DD')`, que é lido em UTC e no Brasil vira o dia anterior.
 * Observação: `created_at` de lotes antigos pode ter sido regravado por RPCs
 * antigas de transferência (antes da 0031); lotes sem data não são escondidos.
 */
export function filtrarLotes(
  lots: Lot[],
  pastures: Pasture[],
  filtro: { retiroId: string; inicio: string; fim: string },
): Lot[] {
  const retiroDoPasto = filtro.retiroId
    ? new Map(pastures.map((p) => [p.id, p.retiro_id]))
    : null;

  return lots.filter((lot) => {
    if (retiroDoPasto) {
      const retiroId = lot.pasture_id ? retiroDoPasto.get(lot.pasture_id) : undefined;
      if (retiroId !== filtro.retiroId) return false;
    }

    const dia = diaLocalDe(lot.created_at);
    if (dia) {
      if (filtro.inicio && dia < filtro.inicio) return false;
      if (filtro.fim && dia > filtro.fim) return false;
    }

    return true;
  });
}

export function useLotFilters() {
  const [selectedRetiroId, setSelectedRetiroId] = useState<string>('');
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [filterEndDate, setFilterEndDate] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);

  const applyFilters = useCallback(
    (lots: Lot[], pastures: Pasture[]): Lot[] =>
      filtrarLotes(lots, pastures, {
        retiroId: selectedRetiroId,
        inicio: filterStartDate,
        fim: filterEndDate,
      }),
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
