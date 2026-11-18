import { useMemo } from 'react';
import { useSuplementosPendentes } from '@/features/supplements/hooks/useSuplementosPendentes';
import { useVisaoOtimistaLotes } from './useVisaoOtimistaLotes';
import { useTabelaLocal } from '@/hooks/useBancoLocal';
import { ordenarPorNome } from '@/lib/bancoLocal';
import { lotesAtivos, lotesArquivados } from '@/entities/lots/arquivamento';
import { useEstadoDoCampo } from './useEstadoDoCampo';
import { useMarcasDosLotes } from './useMarcasDosLotes';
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

  // ─── Suplementos com o que ainda está na outbox ───
  // Suplementos criados offline aparecem imediatamente na UI.
  const mergedSupplements = useSuplementosPendentes(supplements, profile?.farm_id ?? undefined);

  // Lotes com os joins de pasto e suplemento, em ordem de nome (como o select do servidor)
  const lots = useMemo(
    () => montarLotes(lotsLocais.map((l) => semEscopo(l) as Lot), pastures, mergedSupplements),
    [lotsLocais, pastures, mergedSupplements],
  );

  // ─── Lotes com o que ainda está na outbox (visão otimista) ───
  // Mortes, nascimentos e lotes criados/editados/excluídos offline. Os efeitos
  // já gravados nas linhas do banco local (`_pendentes`) não são somados de
  // novo; a visão só completa o que ainda não está gravado.
  const lotesOtimistas = useVisaoOtimistaLotes(lots);
  // Lotes com lançamento não enviado ou com problema (selo na listagem, issue #36)
  const { marcas: marcasDeLote, parados: lancamentosParados } = useMarcasDosLotes();

  const mergedLots = useMemo(() => {
    const pastureById = new Map(pastures.map((pa) => [pa.id, pa]));
    const supplementById = new Map(mergedSupplements.map((sup) => [sup.id, sup]));
    // Lote criado/alterado offline não traz os joins: refaz pelo id
    return lotesOtimistas.map((lote) => {
      const pasture = lote.pasture_id ? pastureById.get(lote.pasture_id) : undefined;
      const supplement = lote.supplement_id ? supplementById.get(lote.supplement_id) : undefined;
      const joins = lote as Lot & { pastures?: unknown; supplements?: unknown };
      return {
        ...lote,
        pastures: pasture ?? joins.pastures ?? null,
        supplements: supplement ?? joins.supplements ?? null,
      } as Lot;
    });
  }, [lotesOtimistas, pastures, mergedSupplements]);

  // Lotes arquivados ficam fora das listas operacionais, mas a tela de rebanho
  // mostra uma aba própria com eles (e o admin pode desarquivar).
  const activeLots = useMemo(() => lotesAtivos(mergedLots), [mergedLots]);
  const archivedLots = useMemo(
    () => lotesArquivados((lots as Array<Lot & { _removido?: boolean }>).filter((l) => !l._removido)),
    [lots],
  );

  const loading =
    aguardandoPacote ||
    lotsLoading || pasturesLoading || supplementsLoading || breedsLoading || retirosLoading;

  return {
    lots: activeLots,
    marcasDeLote,
    lancamentosParados,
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
