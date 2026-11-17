import { useMemo, useCallback } from 'react';
import { useOfflineData } from '@/hooks/useOfflineData';
import { enfileirar } from '@/lib/outbox';
import { useEscopo } from '@/hooks/useBancoLocal';
import { lerTabela } from '@/lib/bancoLocal';
import { semEscopo } from '@/lib/gestaoLocal';
import {
  validarPeriodo,
  type DadosPeriodo,
  type PayloadConfinamento,
} from '@/lib/outbox/executores/suplementosConfinamentoReposicao';
import { mergeConfinementRowsByPeriod, type MergedConfinementRow, sumBy } from '@/lib/aggregation';
import { PeriodoOcupadoError, outroNoMesmoPeriodo } from '@/lib/registrosMensais';
import type { ConfinementData, Profile } from '@/types';

interface UseConfinementOptions {
  profile: Profile | null;
  retiroId?: string | null;
  startDate?: string;
  endDate?: string;
}

export function useConfinement({ profile, retiroId, startDate, endDate }: UseConfinementOptions) {
  const farmId = profile?.farm_id ?? '';

  const contextKey = profile?.role === 'foreman'
    ? `fmn_${profile.id}_${profile.retiro_ids?.join('-') ?? ''}`
    : profile?.role ?? 'guest';
  const escopo = useEscopo(profile);
  const anoInicial = startDate ? Number(startDate.split('-')[0]) : null;
  const anoFinal = endDate ? Number(endDate.split('-')[0]) : null;

  // Online: servidor. Servidor fora do ar ou offline: `confinement_data` do banco do
  // aparelho, pelo escopo do perfil. A chave leva a fazenda: nunca mistura fazendas.
  const { data: rawData, loading, error, isOffline, isStale, refresh, origem } = useOfflineData<ConfinementData>({
    key: `confinement_${farmId}_${contextKey}_${retiroId ?? 'todos'}_${anoInicial ?? ''}_${anoFinal ?? ''}`,
    tableName: 'confinement_data',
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
        (await lerTabela('confinement_data', e))
          .filter((r) => r.farm_id === farmId)
          .filter((r) => !retiroId || r.retiro_id === retiroId)
          .filter((r) => (anoInicial == null || r.year >= anoInicial) && (anoFinal == null || r.year <= anoFinal))
          .map((r) => semEscopo(r) as ConfinementData)
          .sort((a, b) => b.year - a.year || b.month - a.month),
    },
  });

  const merged = useMemo(() => mergeConfinementRowsByPeriod(rawData), [rawData]);

  const metrics = useMemo(() => {
    if (merged.length === 0) return null;

    const totalAnimals = sumBy(merged, (r) => r.num_animals);

    // Weighted averages across all periods
    const getWeighted = (key: keyof MergedConfinementRow) => {
      const valid = merged.filter((r) => (r[key] as number) != null && r.num_animals > 0);
      if (valid.length === 0) return 0;
      const sum = valid.reduce((s, r) => s + (r[key] as number) * r.num_animals, 0);
      return sum / valid.reduce((s, r) => s + r.num_animals, 0);
    };

    return {
      totalAnimals,
      gmd: getWeighted('gmd'),
      gdc: getWeighted('gdc'),
      carcassYield: getWeighted('carcass_yield_percentage'),
      feedConversion: getWeighted('feed_conversion'),
      feedEfficiency: getWeighted('feed_efficiency'),
      carcassWeight: getWeighted('carcass_weight'),
      avgDays: Math.round(getWeighted('avg_consumption_days')),
      nutritionCost: getWeighted('nutrition_cost'),
      operationalCost: getWeighted('operational_cost'),
      avgPrice: getWeighted('avg_sale_price_arroba'),
      profit: getWeighted('profit'),
    };
  }, [merged]);

  /**
   * Salva o lançamento do período (retiro + mês/ano) SEMPRE pela outbox, com ou
   * sem internet. No servidor vira um upsert pela chave do período, igual à
   * tela antiga; recusas aparecem em "Pendências com problema".
   * Lança a validação, `ErroOutboxCheia` ou `ErroSemEspaco` (nada foi guardado).
   */
  const submitEntry = useCallback(async (entry: Partial<ConfinementData>) => {
    if (!farmId) throw new Error('Fazenda não identificada');

    // O registro é identificado pelo id: editar atualiza o MESMO id e nunca
    // sobrescreve outro período (ver src/lib/registrosMensais.ts).
    const resto: Record<string, unknown> = { ...entry };
    delete resto.created_at;
    delete resto.updated_at;
    const payload: PayloadConfinamento = {
      acao: 'salvar',
      dados: { ...resto, id: entry.id || crypto.randomUUID(), farm_id: farmId } as DadosPeriodo,
    };
    const invalido = validarPeriodo(payload, 1900);
    if (invalido) throw new Error(invalido);

    // Aviso antecipado: o período de destino já tem OUTRO lançamento deste retiro.
    // Offline o banco tem a palavra final (vai para Pendências como PERIODO_OCUPADO).
    if (outroNoMesmoPeriodo(payload.dados, rawData)) {
      throw new PeriodoOcupadoError('confinement', Number(payload.dados.month), Number(payload.dados.year));
    }

    const item = await enfileirar('confinamento', payload, { farmId, usuarioId: profile?.id });
    // A outbox avisa (app:data-synced) quando subir; aqui só reaproveita o cache.
    void refresh();
    return { id: payload.dados.id, itemId: item.id, offline: typeof navigator !== 'undefined' && !navigator.onLine };
  }, [farmId, profile?.id, refresh, rawData]);

  /** Exclui um lançamento pela outbox (apagar de novo não muda nada no servidor). */
  const deleteEntry = useCallback(async (id: string, rotulo?: string) => {
    if (!id) throw new Error('Lançamento sem identificador.');
    const payload: PayloadConfinamento = { acao: 'excluir', id, rotulo };
    await enfileirar('confinamento', payload, { farmId: farmId || undefined, usuarioId: profile?.id });
  }, [farmId, profile?.id]);

  return {
    state: {
      data: rawData, merged, loading, error, isOffline, isStale,
      /** Lido do banco do aparelho (servidor fora do ar ou offline). */
      dadosDoAparelho: origem === 'local',
      escopo,
    },
    actions: { refresh, submitEntry, deleteEntry },
    computed: { metrics },
  };
}

export type { MergedConfinementRow };
