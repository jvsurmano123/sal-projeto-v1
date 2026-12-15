import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { buscarTodasAsPaginas } from '@/lib/buscarTodasAsPaginas';
import { lerTabela, type Escopo } from '@/lib/bancoLocal';
import { useEscopo } from '@/hooks/useBancoLocal';
import {
  calcularGraficosDashboard,
  type DistribuicaoDashboard,
  type MorteDashboard,
  type NascimentoDashboard,
  type LoteDashboard,
  type SuplementoDashboard,
  type TransferenciaDashboard,
} from '../utils/calculosDashboard';
import type { Profile, Transferencia } from '@/types';
import { carregarMovimentosDoAparelho, carregarMovimentosDoServidor } from './movimentosDoRebanho';

/** Linhas das consultas paginadas do dashboard. */
interface LinhaDistribuicaoDashboard {
  id: string;
  lot_id: string | null;
  amount_delivered_kg: number;
  delivery_date: string;
  cocho_bags_added?: number | null;
  reservoir_bags_added?: number | null;
}
type LinhaTransferenciaDashboard = Pick<Transferencia, 'id' | 'pasture_origem_id' | 'quantidade_total' | 'destinos' | 'created_at'>;

export interface MonthlyConsumption { month: string; kg: number; bags: number; }
export interface MonthlyHeadcount { month: string; animais: number; lotes: number; }
/** `null` = mês sem animal-dia (sem lote com suplemento): não há meta nem realizado. */
export interface PlanVsActual { month: string; meta: number | null; realizado: number | null; }
export interface RetiroDistribution { nome: string; kg: number; fill: string; }
export interface ChartDataResult {
  consumption: MonthlyConsumption[]; headcount: MonthlyHeadcount[];
  planVsActual: PlanVsActual[]; retiroDistribution: RetiroDistribution[];
  loading: boolean; error: string | null; refresh: () => Promise<void>;
  /** Gráficos montados com o banco do aparelho (só 60 dias de distribuições). */
  dadosDoAparelho: boolean;
  escopo: Escopo | null;
}

const SEM_DADOS_GRAFICOS: DashboardData = { distributions: [], lots: [], supplements: [], transfers: [], mortes: [], nascimentos: [] };


/** Dados que alimentam os gráficos (vindos do servidor ou do banco local). */
interface DashboardData {
  distributions: DistribuicaoDashboard[];
  lots: LoteDashboard[];
  supplements: SuplementoDashboard[];
  transfers: TransferenciaDashboard[];
  /** Mortes e nascimentos: sem eles o efetivo reconstruído tem um degrau em cada baixa. */
  mortes: MorteDashboard[];
  nascimentos: NascimentoDashboard[];
}

/** Junta o nome do retiro em cada distribuição (lote → pasto → retiro). */
function comNomeDoRetiro(
  dists: LinhaDistribuicaoDashboard[],
  lots: LoteDashboard[],
  pastures: { id: string; retiro_id: string }[],
  retiros: { id: string; name: string }[],
): DistribuicaoDashboard[] {
  const retiroMap = new Map(retiros.map((r) => [r.id, r.name]));
  const pastureMap = new Map(pastures.map((p) => [p.id, retiroMap.get(p.retiro_id) || 'Desconhecido']));
  const lotMap = new Map(lots.map((l) => [l.id, l]));
  return dists
    .filter((d): d is LinhaDistribuicaoDashboard & { lot_id: string } => !!d.lot_id)
    .map((d) => ({
      ...d,
      retiro_nome: pastureMap.get(lotMap.get(d.lot_id)?.pasture_id ?? '') || 'Desconhecido',
    }));
}

/**
 * Banco local (pacote de campo): servidor fora do ar ou aparelho offline.
 * Distribuições só dos últimos 60 dias e transferências de 90 (janela do pacote).
 */
export async function carregarGraficosDoAparelho(escopo: Escopo, farmId: string): Promise<DashboardData> {
  const movimentos = await carregarMovimentosDoAparelho(escopo, farmId);
  const [retiros, pastures, lots, supplements, transfers, dists] = await Promise.all([
    lerTabela('retiros', escopo),
    lerTabela('pastures', escopo),
    lerTabela('lots', escopo),
    lerTabela('supplements', escopo),
    lerTabela('transferencias', escopo),
    lerTabela('distribuicoes', escopo),
  ]);
  const lotesDaFazenda = lots.filter((l) => l.farm_id === farmId);
  const lotIds = new Set(lotesDaFazenda.map((l) => l.id));
  return {
    lots: lotesDaFazenda,
    supplements: supplements.filter((s) => s.farm_id === farmId),
    transfers: transfers.filter((t) => t.farm_id === farmId && t.status === 'concluida'),
    mortes: movimentos.mortes,
    nascimentos: movimentos.nascimentos,
    distributions: comNomeDoRetiro(
      dists.filter((d) => lotIds.has(d.lot_id)),
      lotesDaFazenda,
      pastures,
      retiros.filter((r) => r.farm_id === farmId),
    ),
  };
}

/**
 * Executa as 6 consultas ao Supabase (com paginação).
 * Qualquer erro lança: nada de dado parcial na tela.
 */
async function loadFromServer(farmId: string): Promise<DashboardData> {
  const currentYear = new Date().getFullYear();

  const retRes = await supabase.from('retiros').select('id, name').eq('farm_id', farmId);
  if (retRes.error) throw retRes.error;
  const retiros = (retRes.data ?? []) as { id: string; name: string }[];
  const retiroIds = retiros.map((r) => r.id);

  const [lotRes, suppRes, pastRes, transf, movimentos] = await Promise.all([
    buscarTodasAsPaginas<LoteDashboard>((de, ate) =>
      supabase.from('lots')
        .select('id, animal_count, pasture_id, supplement_id, created_at, arquivado_em, animais_ao_arquivar')
        .eq('farm_id', farmId)
        .order('id', { ascending: true })
        .range(de, ate),
    ),
    supabase.from('supplements').select('id, consumption_g_day').eq('farm_id', farmId),
    retiroIds.length > 0
      ? supabase.from('pastures').select('id, name, retiro_id').in('retiro_id', retiroIds)
      : Promise.resolve({ data: [], error: null }),
    buscarTodasAsPaginas<LinhaTransferenciaDashboard>((de, ate) =>
      supabase.from('transferencias')
        .select('id, pasture_origem_id, quantidade_total, destinos, created_at')
        .eq('farm_id', farmId)
        .eq('status', 'concluida')
        .gte('created_at', `${currentYear - 1}-01-01`)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(de, ate),
    ),
    carregarMovimentosDoServidor(farmId, `${currentYear - 1}-01-01`),
  ]);

  // Erro em qualquer consulta: não mostra dado incompleto.
  if (suppRes.error) throw suppRes.error;
  if (pastRes.error) throw pastRes.error;

  const lotes = lotRes;
  const supps = (suppRes.data ?? []) as SuplementoDashboard[];
  const past = (pastRes.data ?? []) as { id: string; retiro_id: string }[];

  const lotIds = lotes.map((l) => l.id);
  let dists: LinhaDistribuicaoDashboard[] = [];
  if (lotIds.length > 0) {
    dists = await buscarTodasAsPaginas<LinhaDistribuicaoDashboard>((de, ate) =>
      supabase.from('distributions')
        .select('id, lot_id, amount_delivered_kg, delivery_date, cocho_bags_added, reservoir_bags_added')
        .in('lot_id', lotIds)
        .gte('delivery_date', `${currentYear - 1}-01-01`)
        .order('delivery_date', { ascending: true })
        .order('id', { ascending: true })
        .range(de, ate),
    );
  }

  return {
    distributions: comNomeDoRetiro(dists, lotes, past, retiros),
    lots: lotes,
    supplements: supps,
    transfers: transf,
    mortes: movimentos.mortes,
    nascimentos: movimentos.nascimentos,
  };
}

/**
 * @param bagWeightKg peso do saco da fazenda — só para estimar sacos de
 *   registros antigos sem sacos gravados (os novos usam os sacos gravados).
 */
export function useDistributionCharts(profile: Profile | null, bagWeightKg?: number | null): ChartDataResult {
  const escopo = useEscopo(profile);
  const farmId = profile?.farm_id ?? null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dados, setDados] = useState<{ farmId: string | null; origem: 'servidor' | 'local' } & DashboardData>({
    farmId: null,
    origem: 'servidor',
    ...SEM_DADOS_GRAFICOS,
  });
  const dadosRef = useRef(dados);
  dadosRef.current = dados;
  const farmIdRef = useRef(farmId);
  farmIdRef.current = farmId;

  const fetchData = useCallback(async () => {
    if (!farmId) { setLoading(false); return; }
    const vigente = () => farmIdRef.current === farmId;
    setError(null);
    // Troca de fazenda: não mostra os gráficos da anterior enquanto carrega.
    if (dadosRef.current.farmId !== farmId) setLoading(true);

    // ─── Online: servidor (12 meses, paginado) ───
    if (navigator.onLine) {
      try {
        const doServidor = await loadFromServer(farmId);
        if (!vigente()) return;
        setDados({ farmId, origem: 'servidor', ...doServidor });
        setLoading(false);
        return;
      } catch (e) {
        if (!vigente()) return;
        console.error('[useDistributionCharts] Erro ao buscar no servidor:', e);
        // Um erro de consulta nunca substitui dado bom que já está na tela.
        if (dadosRef.current.farmId === farmId && dadosRef.current.origem === 'servidor') {
          setLoading(false);
          return;
        }
      }
    }

    // ─── Servidor fora do ar ou offline: banco local (pacote de campo) ───
    try {
      if (!escopo) throw new Error('Sem dados do campo neste aparelho');
      const doAparelho = await carregarGraficosDoAparelho(escopo, farmId);
      if (!vigente()) return;
      setDados({ farmId, origem: 'local', ...doAparelho });
    } catch (e) {
      if (!vigente()) return;
      setError(e instanceof Error ? e.message : 'Erro ao carregar dados');
    } finally {
      if (vigente()) setLoading(false);
    }
  }, [farmId, escopo]);

  useEffect(() => {
    void fetchData();
    const iv = setInterval(() => void fetchData(), 5 * 60 * 1000);
    return () => clearInterval(iv);
  }, [fetchData]);

  const daFazendaAtual = dados.farmId === farmId;
  const atuais = daFazendaAtual ? dados : SEM_DADOS_GRAFICOS;

  // Cálculo puro (utils/calculosDashboard): janela de 12 meses, efetivo
  // reconstruído mês a mês, meta só onde há animal-dia, sacos gravados.
  const chartData = useMemo(
    () => calcularGraficosDashboard({
      lots: atuais.lots,
      supplements: atuais.supplements,
      transfers: atuais.transfers,
      distributions: atuais.distributions,
      mortes: atuais.mortes,
      nascimentos: atuais.nascimentos,
      bagWeightKg,
    }),
    [atuais.distributions, atuais.lots, atuais.supplements, atuais.transfers, atuais.mortes, atuais.nascimentos, bagWeightKg],
  );

  return {
    ...chartData,
    loading: daFazendaAtual ? loading : !!farmId,
    error,
    dadosDoAparelho: daFazendaAtual && dados.origem === 'local',
    escopo,
    refresh: fetchData,
  };
}
