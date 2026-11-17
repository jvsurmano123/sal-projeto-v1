import { useMemo, useCallback, useState, useEffect } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { assinarPendencias, enfileirar, listarPendencias } from '@/lib/outbox';
import { useEscopo } from '@/hooks/useBancoLocal';
import { lerTabela } from '@/lib/bancoLocal';
import { semEscopo } from '@/lib/gestaoLocal';
import {
  validarPeriodo,
  type DadosPeriodo,
  type PayloadReposicao,
} from '@/lib/outbox/executores/suplementosConfinamentoReposicao';
import { mergeReplacementRowsByPeriod, type MergedReplacementRow, sumBy } from '@/lib/aggregation';
import { PeriodoOcupadoError, outroNoMesmoPeriodo } from '@/lib/registrosMensais';
import type { ReplacementData, Profile } from '@/types';

interface UseReplacementOptions {
  profile: Profile | null;
  retiroId?: string | null;
  startDate?: string;
  endDate?: string;
}

export function useReplacement({ profile, retiroId, startDate, endDate }: UseReplacementOptions) {
  const farmId = profile?.farm_id ?? '';

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);

  // Monitora status de conexão
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Lançamentos de reposição ainda não enviados (outbox), atualizado a cada mudança.
  useEffect(() => {
    let ativo = true;
    const atualizar = async () => {
      try {
        const itens = await listarPendencias();
        if (ativo) setPendingCount(itens.filter((i) => i.tipo === 'reposicao').length);
      } catch {
        // outbox indisponível: mantém a última contagem
      }
    };
    void atualizar();
    let parar: (() => void) | undefined;
    try {
      parar = assinarPendencias(() => { void atualizar(); });
    } catch {
      parar = undefined;
    }
    return () => {
      ativo = false;
      parar?.();
    };
  }, []);

  const contextKey = profile?.role === 'foreman'
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-') ?? ''}`
    : profile?.role ?? 'guest';
  const escopo = useEscopo(profile);
  const anoInicial = startDate ? Number(startDate.split('-')[0]) : null;
  const anoFinal = endDate ? Number(endDate.split('-')[0]) : null;

  // Online: servidor. Servidor fora do ar ou offline: `replacement_data` do banco do
  // aparelho, pelo escopo do perfil. A chave leva a fazenda: nunca mistura fazendas.
  const { data: rawData, loading, error, isOffline, isStale, refresh, origem } = useOfflineData<ReplacementData>({
    key: `replacement_${farmId}_${contextKey}_${retiroId ?? 'todos'}_${anoInicial ?? ''}_${anoFinal ?? ''}`,
    tableName: 'replacement_data',
    filter: (query) => {
      let q = query.eq('farm_id', farmId);
      if (retiroId) {
        q = q.eq('retiro_id', retiroId);
      }
      if (anoInicial) {
        q = q.gte('year', anoInicial);
      }
      if (anoFinal) {
        q = q.lte('year', anoFinal);
      }
      return q.order('year', { ascending: false }).order('month', { ascending: false });
    },
    dependencies: [farmId, retiroId, anoInicial, anoFinal, escopo],
    enabled: !!farmId,
    local: {
      escopo,
      ler: async (e) =>
        (await lerTabela('replacement_data', e))
          .filter((r) => r.farm_id === farmId)
          .filter((r) => !retiroId || r.retiro_id === retiroId)
          .filter((r) => (anoInicial == null || r.year >= anoInicial) && (anoFinal == null || r.year <= anoFinal))
          .map((r) => semEscopo(r) as ReplacementData)
          .sort((a, b) => b.year - a.year || b.month - a.month),
    },
  });

  const merged = useMemo(() => mergeReplacementRowsByPeriod(rawData), [rawData]);

  const metrics = useMemo(() => {
    if (merged.length === 0) return null;

    const totalAnimals = sumBy(merged, (r) => r.num_animals);

    const getWeighted = (key: keyof MergedReplacementRow) => {
      const valid = merged.filter((r) => (r[key] as number) != null && r.num_animals > 0);
      if (valid.length === 0) return 0;
      const sum = valid.reduce((s, r) => s + (r[key] as number) * r.num_animals, 0);
      return sum / valid.reduce((s, r) => s + r.num_animals, 0);
    };

    return {
      totalAnimals,
      avgWeight: getWeighted('avg_weight_kg'),
      avgPriceArroba: getWeighted('avg_price_arroba'),
      avgPricePerKg: getWeighted('price_per_kg'),
      totalFreight: sumBy(merged, (r) => r.freight_cost),
      totalCommission: sumBy(merged, (r) => r.commission_cost),
      periodsCount: merged.length,
    };
  }, [merged]);

  /**
   * Salva o lançamento do período (retiro + mês/ano) SEMPRE pela outbox, com ou
   * sem internet. No servidor vira um upsert pela chave do período, igual à
   * tela antiga; recusas aparecem em "Pendências com problema".
   * Lança a validação, `ErroOutboxCheia` ou `ErroSemEspaco` (nada foi guardado).
   */
  const submitEntry = useCallback(async (entry: Partial<ReplacementData>) => {
    if (!farmId) throw new Error('Fazenda não identificada');

    // O registro é identificado pelo id: editar atualiza o MESMO id e nunca
    // sobrescreve outro período (ver src/lib/registrosMensais.ts).
    const resto: Record<string, unknown> = { ...entry };
    delete resto.created_at;
    delete resto.updated_at;
    const payload: PayloadReposicao = {
      acao: 'salvar',
      dados: { ...resto, id: entry.id || crypto.randomUUID(), farm_id: farmId } as DadosPeriodo,
    };
    const invalido = validarPeriodo(payload, 2000);
    if (invalido) throw new Error(invalido);

    // Aviso antecipado: o período de destino já tem OUTRO lançamento deste retiro.
    // Offline o banco tem a palavra final (vai para Pendências como PERIODO_OCUPADO).
    if (outroNoMesmoPeriodo(payload.dados, rawData)) {
      throw new PeriodoOcupadoError('replacement', Number(payload.dados.month), Number(payload.dados.year));
    }

    const item = await enfileirar('reposicao', payload, { farmId, usuarioId: profile?.id });
    // A outbox avisa (app:data-synced) quando subir; aqui só reaproveita o cache.
    void refresh();
    return { id: payload.dados.id, itemId: item.id, offline: typeof navigator !== 'undefined' && !navigator.onLine };
  }, [farmId, profile?.id, refresh, rawData]);

  /** Exclui um lançamento pela outbox (apagar de novo não muda nada no servidor). */
  const deleteEntry = useCallback(async (id: string, rotulo?: string) => {
    if (!id) throw new Error('Lançamento sem identificador.');
    const payload: PayloadReposicao = { acao: 'excluir', id, rotulo };
    await enfileirar('reposicao', payload, { farmId: farmId || undefined, usuarioId: profile?.id });
  }, [farmId, profile?.id]);

  return {
    state: {
      data: rawData, merged, loading, error, isOffline, isStale,
      /** Lido do banco do aparelho (servidor fora do ar ou offline). */
      dadosDoAparelho: origem === 'local',
      escopo,
    },
    actions: { refresh, submitEntry, deleteEntry },
    computed: { metrics, isOnline, pendingCount },
  };
}

export type { MergedReplacementRow };
