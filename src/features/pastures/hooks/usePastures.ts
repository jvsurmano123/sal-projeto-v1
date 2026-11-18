import { useMemo, useState } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { lotesAtivos } from '@/entities/lots/arquivamento';
import { lotesParaEscrita } from '@/entities/lots/provisorio';
import { mapaLoteAtivoPorPasto } from '@/entities/lots/loteDoPasto';
import { getHerdContextKey } from '@/lib/offlineContext';
import { ordenarPorNome } from '@/lib/bancoLocal';
import { useTabelaLocal } from '@/hooks/useBancoLocal';
import { useDadosDoAparelho } from '@/features/field/hooks/useDadosDoAparelho';
import { pastosDaFazenda, retirosDaFazenda, semEscopo } from '../lib/leituraLocal';
import type { Lot, Pasture, Profile, Reservoir, Retiro, Supplement } from '@/types';

interface UsePasturesProps {
  profile: Profile | null;
}

export function usePastures({ profile }: UsePasturesProps) {
  const [selectedRetiro, setSelectedRetiro] = useState<string>('');
  const [pastureListSearch, setPastureListSearch] = useState('');

  // Chave de contexto do cache antigo (só para os cochos, que não vêm no pacote de campo)
  const contextKey = getHerdContextKey(profile);

  // Retiros, pastos, lotes e suplementos: banco local (pacote de campo)
  const { escopo, meta, semDadosLocais, atualizando, refresh } = useDadosDoAparelho(profile);
  const farmId = profile?.farm_id ?? null;
  const role = profile?.role;
  const retiroKey = (profile?.retiro_ids ?? []).join(',');
  const perfilLeitura = useMemo(
    () => ({ role, retiro_ids: retiroKey ? retiroKey.split(',') : [] }),
    [role, retiroKey],
  );

  const retirosLocal = useTabelaLocal('retiros', escopo);
  const pasturesLocal = useTabelaLocal('pastures', escopo);
  const lotsLocal = useTabelaLocal('lots', escopo);
  const supplementsLocal = useTabelaLocal('supplements', escopo);

  const retiros = useMemo<Retiro[]>(
    () => retirosDaFazenda(retirosLocal.linhas, farmId, perfilLeitura),
    [retirosLocal.linhas, farmId, perfilLeitura],
  );

  const pastures = useMemo<Pasture[]>(
    () => pastosDaFazenda(pasturesLocal.linhas, retirosLocal.linhas, farmId, perfilLeitura),
    [pasturesLocal.linhas, retirosLocal.linhas, farmId, perfilLeitura],
  );

  // Pasto mostra e reatribui só lotes ativos: um lote arquivado nunca pode
  // ser "o lote do pasto" (nem perder o pasto ao editar outro lote).
  const lots = useMemo<Lot[]>(
    () =>
      lotesAtivos(
        ordenarPorNome(lotsLocal.linhas.filter((l) => l.farm_id === farmId).map((l) => semEscopo(l) as Lot)),
      ),
    [lotsLocal.linhas, farmId],
  );

  // Ocupação do pasto (`lots`) inclui o lote provisório de nascimento (issue #42): o pasto
  // não aparece livre. Já o que alimenta ESCRITA por id (reatribuir/editar lote) o exclui,
  // pois o id local não existe no servidor.
  const lotsParaEscrita = useMemo(() => lotesParaEscrita(lots), [lots]);

  const supplements = useMemo<Supplement[]>(
    () => supplementsLocal.linhas.filter((s) => s.farm_id === farmId).map((s) => semEscopo(s) as Supplement),
    [supplementsLocal.linhas, farmId],
  );

  const retirosLoading = retirosLocal.carregando;
  const pasturesLoading = pasturesLocal.carregando || retirosLocal.carregando;
  const lotsLoading = lotsLocal.carregando;
  const supplementsLoading = supplementsLocal.carregando;
  // Primeiro pacote sendo baixado agora: ainda não há o que mostrar.
  const baixandoPrimeiroPacote = !meta && atualizando;

  // Depois de gravar no servidor, a tela relê baixando o pacote de novo.
  // Chamadas simultâneas viram uma só ida ao servidor.
  const refreshRetiros = refresh;
  const refreshPastures = refresh;
  const refreshLots = refresh;
  const refreshSupplements = refresh;

  const {
    data: reservoirs,
    loading: reservoirsLoading,
    refresh: refreshReservoirs,
  } = useOfflineData<Reservoir>({
    key: `reservoirs_${profile?.farm_id}_${contextKey}`,
    tableName: 'reservoirs',
    // Só cochos de pastos desta fazenda (o join permite filtrar pela fazenda do retiro)
    select: 'id, pasture_id, name, capacity_kg, pastures!inner(retiros!inner(farm_id))',
    filter: (q) => q.eq('pastures.retiros.farm_id', profile?.farm_id),
    dependencies: [profile?.farm_id, contextKey],
    enabled: !!profile?.farm_id,
  });

  const loading =
    baixandoPrimeiroPacote ||
    retirosLoading ||
    pasturesLoading ||
    lotsLoading ||
    supplementsLoading ||
    reservoirsLoading;

  // Derived: filtra pastos por retiro selecionado
  const pasturesBaseForList = useMemo(() => {
    if (selectedRetiro) {
      return pastures.filter((p) => p.retiro_id === selectedRetiro);
    }
    return pastures;
  }, [pastures, selectedRetiro]);

  // Lote ativo de cada pasto (um lote ativo por pasto)
  const lotePorPasto = useMemo(() => mapaLoteAtivoPorPasto(lots), [lots]);

  // Derived: filtra pastos por busca textual
  const pasturesDisplayedInList = useMemo(() => {
    const q = pastureListSearch.trim().toLowerCase();
    if (!q) return pasturesBaseForList;
    const retiroNames = new Map(retiros.map((r) => [r.id, r.name]));
    return pasturesBaseForList.filter((p) => {
      const retiroName = retiroNames.get(p.retiro_id) ?? '';
      const lot = lotePorPasto.get(p.id);
      const lotText = lot ? `${lot.name} ${String(lot.animal_count)}` : '';
      const haystack = `${p.name} ${retiroName} ${lotText}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [pasturesBaseForList, pastureListSearch, retiros, lotePorPasto]);

  return {
    state: {
      retiros,
      pastures,
      lots,
      lotsParaEscrita,
      supplements,
      reservoirs,
      loading,
      pasturesBaseForList,
      pasturesDisplayedInList,
      selectedRetiro,
      pastureListSearch,
      /** Escopo local para o `SeloIdadeDados`. */
      escopo,
      /** Aparelho sem pacote de campo e sem internet. */
      semDadosLocais,
    },
    actions: {
      refreshRetiros,
      refreshPastures,
      refreshLots,
      refreshSupplements,
      refreshReservoirs,
      setSelectedRetiro,
      setPastureListSearch,
    },
    computed: {
      isLoading: loading,
    },
  };
}
