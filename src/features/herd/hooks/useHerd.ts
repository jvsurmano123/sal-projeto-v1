import { useMemo } from 'react';
import { useOfflineQueue } from '@/hooks/useOfflineQueue';
import { useTabelaLocal } from '@/hooks/useBancoLocal';
import { ordenarPorNome } from '@/lib/bancoLocal';
import { lotesAtivos, lotesArquivados } from '@/entities/lots/arquivamento';
import { useEstadoDoCampo } from './useEstadoDoCampo';
import { montarLotes, montarPastos, semEscopo } from '../utils/lotesLocais';
import type { Lot, Supplement, Profile, Retiro, Breed } from '@/types';

/**
 * Lotes, pastos, suplementos, retiros e raças do rebanho, lidos do banco local
 * (pacote de campo). Funciona offline mesmo que a tela nunca tenha sido aberta
 * no aparelho. O pacote já vem filtrado pelo servidor (o capataz só recebe os
 * pastos e lotes dos retiros dele), então aqui não há filtro de visibilidade.
 */
export function useHerd(profile: Profile | null) {
  const { escopo, aguardandoPacote, semDadosLocais, recarregar } = useEstadoDoCampo(profile);

  const { linhas: lotsLocais, carregando: lotsLoading } = useTabelaLocal('lots', escopo);
  const { linhas: pasturesLocais, carregando: pasturesLoading } = useTabelaLocal('pastures', escopo);
  const { linhas: retirosLocais, carregando: retirosLoading } = useTabelaLocal('retiros', escopo);
  const { linhas: supplementsLocais, carregando: supplementsLoading } = useTabelaLocal('supplements', escopo);
  const { linhas: breedsLocais, carregando: breedsLoading } = useTabelaLocal('breeds', escopo);

  const ehAdmin = profile?.role === 'admin';

  // Todos os retiros servem para montar o join dos pastos; a lista exposta
  // (filtro por retiro) continua só para o admin, como antes.
  const todosRetiros = useMemo<Retiro[]>(
    () => ordenarPorNome(retirosLocais.map((r) => semEscopo(r) as Retiro)),
    [retirosLocais],
  );
  const retiros = useMemo<Retiro[]>(() => (ehAdmin ? todosRetiros : []), [ehAdmin, todosRetiros]);

  const pastures = useMemo(
    () => montarPastos(pasturesLocais.map((p) => semEscopo(p)), todosRetiros),
    [pasturesLocais, todosRetiros],
  );

  const supplements = useMemo<Supplement[]>(
    () => ordenarPorNome(supplementsLocais.map((s) => semEscopo(s) as Supplement)),
    [supplementsLocais],
  );

  const breeds = useMemo<Breed[]>(
    () => ordenarPorNome(breedsLocais.map((b) => semEscopo(b) as Breed)),
    [breedsLocais],
  );

  // ─── Merge de operações offline pendentes (localStorage) ───
  // Suplementos/lotes criados offline aparecem imediatamente na UI.
  const pendingLotOps = useOfflineQueue('lot', profile?.farm_id ?? undefined);
  const pendingSuppOps = useOfflineQueue('supplement', profile?.farm_id ?? undefined);

  const mergedSupplements = useMemo(() => {
    const upserts = pendingSuppOps
      .filter((op) => op.action === 'upsert')
      .map((op) => op.payload as unknown as Supplement);
    const deleteIds = new Set(
      pendingSuppOps
        .filter((op) => op.action === 'delete')
        .map((op) => op.payload.id as string),
    );
    const upsertIds = new Set(upserts.map((u) => u.id));
    const base = supplements.filter((s) => !deleteIds.has(s.id) && !upsertIds.has(s.id));
    return [...base, ...upserts];
  }, [supplements, pendingSuppOps]);

  // Lotes com os joins de pasto e suplemento, em ordem de nome (como o select do servidor)
  const lots = useMemo(
    () => montarLotes(lotsLocais.map((l) => semEscopo(l) as Lot), pastures, mergedSupplements),
    [lotsLocais, pastures, mergedSupplements],
  );

  const mergedLots = useMemo(() => {
    const pastureById = new Map(pastures.map((pa) => [pa.id, pa]));
    const supplementById = new Map(mergedSupplements.map((sup) => [sup.id, sup]));
    const baseById = new Map(lots.map((l) => [l.id, l as Lot]));

    const comJoins = (lote: Lot): Lot => {
      const pasture = lote.pasture_id ? pastureById.get(lote.pasture_id) : undefined;
      const supplement = lote.supplement_id ? supplementById.get(lote.supplement_id) : undefined;
      return { ...lote, pastures: pasture ?? null, supplements: supplement ?? null } as Lot;
    };

    const pendentes = new Map<string, Lot>();
    for (const op of pendingLotOps) {
      if (op.action !== 'upsert') continue;
      const p = op.payload;
      const id = p.id as string;
      const campos: Record<string, unknown> = { ...p };
      delete campos._modo;
      // Update offline traz só os campos alterados: aplica sobre o lote atual
      // (a quantidade continua a do servidor; ela só muda por RPC).
      const atual = pendentes.get(id) ?? baseById.get(id);
      if (p._modo === 'update') {
        if (!atual) continue;
        pendentes.set(id, comJoins({ ...atual, ...campos, animal_count: atual.animal_count } as Lot));
      } else {
        pendentes.set(id, comJoins({
          ...(campos as unknown as Lot),
          pasture_id: (p.pasture_id as string | null) ?? null,
          supplement_id: (p.supplement_id as string | null) ?? null,
          animal_count: Number(p.animal_count) || 0,
        }));
      }
    }

    const deleteIds = new Set(
      pendingLotOps
        .filter((op) => op.action === 'delete')
        .map((op) => op.payload.id as string),
    );
    const base = (lots as Lot[]).filter((l) => !deleteIds.has(l.id) && !pendentes.has(l.id));
    return [...base, ...pendentes.values()];
  }, [lots, pastures, mergedSupplements, pendingLotOps]);

  // Lotes arquivados ficam fora das listas operacionais, mas a tela de rebanho
  // mostra uma aba própria com eles (e o admin pode desarquivar).
  const activeLots = useMemo(() => lotesAtivos(mergedLots), [mergedLots]);
  const archivedLots = useMemo(() => lotesArquivados(lots as Lot[]), [lots]);

  const loading =
    aguardandoPacote ||
    lotsLoading || pasturesLoading || supplementsLoading || breedsLoading || retirosLoading;

  return {
    lots: activeLots,
    archivedLots,
    pastures,
    supplements: mergedSupplements,
    retiros,
    breeds,
    loading,
    /** Sem pacote neste aparelho e sem conseguir baixar: a tela mostra o aviso. */
    semDadosLocais,
    escopo,
    /** Baixa o pacote de novo; a tela se atualiza sozinha quando ele chega. */
    refreshLots: recarregar,
  };
}
