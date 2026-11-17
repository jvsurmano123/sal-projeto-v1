/**
 * Cálculos puros do Dashboard (gráficos e consumo médio).
 *
 * Mesma regra do relatório de desvios: para cada lote, reconstrói o número de
 * animais dia a dia (de hoje para trás, desfazendo as transferências) e soma
 * animal-dia. Todas as datas são no fuso do aparelho e nunca passam de hoje.
 */
import { comSaidaDoArquivamento } from '@/entities/lots/arquivamento';

export const MESES_ABREV = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
/** Peso do saco usado só quando a fazenda não informou o dela. */
export const PESO_SACO_PADRAO_KG = 30;

export interface LoteDashboard {
  id: string;
  animal_count?: number | null;
  pasture_id: string | null;
  supplement_id?: string | null;
  created_at?: string | null;
  arquivado_em?: string | null;
  animais_ao_arquivar?: number | null;
}

export interface TransferenciaDashboard {
  pasture_origem_id: string | null;
  quantidade_total: number;
  destinos?: ReadonlyArray<{ pasture_destino_id: string; quantidade: number }> | null;
  created_at: string;
}

export interface DistribuicaoDashboard {
  id: string;
  lot_id: string;
  amount_delivered_kg: number | null;
  delivery_date: string;
  cocho_bags_added?: number | null;
  reservoir_bags_added?: number | null;
  retiro_nome?: string;
}

export interface SuplementoDashboard {
  id: string;
  consumption_g_day?: number | null;
}

export interface MesDoGrafico {
  rotulo: string;
  inicio: Date;
  /** Último instante do mês — ou de hoje, no mês corrente. */
  fim: Date;
}

/** Primeiro dia (local) da janela de 12 meses que o Dashboard mostra. */
export function inicioJanelaDashboard(agora: Date = new Date()): Date {
  return new Date(agora.getFullYear(), agora.getMonth() - 11, 1);
}

/** Os 12 meses do gráfico (o mais antigo primeiro), com o mês corrente cortado em hoje. */
export function mesesDoGrafico(agora: Date = new Date()): MesDoGrafico[] {
  const meses: MesDoGrafico[] = [];
  for (let i = 11; i >= 0; i--) {
    const inicio = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    const fimDoMes = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0, 23, 59, 59, 999);
    const fimDeHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 23, 59, 59, 999);
    meses.push({
      rotulo: `${MESES_ABREV[inicio.getMonth()]} '${String(inicio.getFullYear()).slice(2)}`,
      inicio,
      fim: fimDoMes > fimDeHoje ? fimDeHoje : fimDoMes,
    });
  }
  return meses;
}

/**
 * Sacos de uma distribuição: os sacos gravados (cocho + reservatório). Só para
 * registros antigos, sem sacos gravados, estima pelos kg e o peso do saco.
 */
export function sacosDaDistribuicao(
  d: Pick<DistribuicaoDashboard, 'amount_delivered_kg' | 'cocho_bags_added' | 'reservoir_bags_added'>,
  pesoSacoKg: number = PESO_SACO_PADRAO_KG,
): number {
  if (d.cocho_bags_added != null || d.reservoir_bags_added != null) {
    return (d.cocho_bags_added || 0) + (d.reservoir_bags_added || 0);
  }
  const peso = pesoSacoKg > 0 ? pesoSacoKg : PESO_SACO_PADRAO_KG;
  return Math.round((d.amount_delivered_kg || 0) / peso);
}

/** Transferências que mexem no pasto do lote, da mais recente para a mais antiga. */
export function transferenciasDoLote<T extends TransferenciaDashboard>(
  lote: LoteDashboard,
  transferencias: readonly T[],
): TransferenciaDashboard[] {
  const doPasto = transferencias
    .filter((t) =>
      t.pasture_origem_id === lote.pasture_id ||
      (t.destinos ?? []).some((d) => d.pasture_destino_id === lote.pasture_id),
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  // Lote arquivado: os animais zerados contam até a data do arquivamento
  return comSaidaDoArquivamento({ ...lote, pasture_id: lote.pasture_id ?? null }, doPasto);
}

/**
 * Animal-dia do lote entre `inicio` e `fim` (dias locais, inclusive).
 * `transferencias` já filtradas e ordenadas por `transferenciasDoLote`, e devem
 * incluir as posteriores a `fim` (a reconstrução parte do efetivo atual).
 */
export function diasAnimalDoLote(
  lote: LoteDashboard,
  transferencias: readonly TransferenciaDashboard[],
  inicio: Date,
  fim: Date,
): number {
  const dias: Date[] = [];
  const cursor = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
  while (cursor <= fim) {
    dias.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  let efetivo = lote.animal_count || 0;
  let total = 0;
  let idx = 0;
  const criadoEm = new Date(lote.created_at || '1970-01-01T00:00:00');

  for (let i = dias.length - 1; i >= 0; i--) {
    const inicioDoDia = dias[i];
    const fimDoDia = new Date(inicioDoDia.getFullYear(), inicioDoDia.getMonth(), inicioDoDia.getDate(), 23, 59, 59);

    while (idx < transferencias.length) {
      const t = transferencias[idx];
      if (new Date(t.created_at) >= inicioDoDia) {
        if (t.pasture_origem_id === lote.pasture_id) efetivo += t.quantidade_total;
        const destino = t.destinos?.find((d) => d.pasture_destino_id === lote.pasture_id);
        if (destino) efetivo -= destino.quantidade;
        idx++;
      } else break;
    }

    if (fimDoDia >= criadoEm) total += Math.max(0, efetivo);
  }
  return total;
}

export interface ResumoConsumo {
  entregueKg: number;
  diasAnimal: number;
  esperadoKg: number;
  /** g/cab/dia realizados; null quando não há animal-dia no período. */
  realizadoG: number | null;
  /** g/cab/dia da meta; null quando não há animal-dia no período. */
  metaG: number | null;
}

/** Consumo da fazenda no período (só lotes com suplemento e meta de consumo). */
export function resumoConsumo(
  dados: {
    lots: LoteDashboard[];
    supplements: SuplementoDashboard[];
    transfers: TransferenciaDashboard[];
    distributions: DistribuicaoDashboard[];
  },
  inicio: Date,
  fim: Date,
  agora: Date = new Date(),
): ResumoConsumo {
  // Nunca conta dia futuro: o realizado ainda não aconteceu.
  const fimDeHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 23, 59, 59, 999);
  const fimReal = fim > fimDeHoje ? fimDeHoje : fim;

  let entregueKg = 0;
  let diasAnimal = 0;
  let esperadoKg = 0;

  if (fimReal >= inicio) {
    const metaPorSuplemento = new Map(dados.supplements.map((s) => [s.id, s.consumption_g_day || 0]));
    for (const lote of dados.lots) {
      const metaG = lote.supplement_id ? metaPorSuplemento.get(lote.supplement_id) || 0 : 0;
      if (!metaG) continue;

      const dias = diasAnimalDoLote(lote, transferenciasDoLote(lote, dados.transfers), inicio, fimReal);
      if (dias <= 0) continue;

      for (const d of dados.distributions) {
        if (d.lot_id !== lote.id) continue;
        const data = new Date(d.delivery_date);
        if (data >= inicio && data <= fimReal) entregueKg += d.amount_delivered_kg || 0;
      }
      diasAnimal += dias;
      esperadoKg += (metaG * dias) / 1000;
    }
  }

  return {
    entregueKg,
    diasAnimal,
    esperadoKg,
    realizadoG: diasAnimal > 0 ? Math.round((entregueKg * 1000) / diasAnimal) : null,
    metaG: diasAnimal > 0 ? Math.round((esperadoKg * 1000) / diasAnimal) : null,
  };
}

export interface DadosGraficos {
  lots: LoteDashboard[];
  supplements: SuplementoDashboard[];
  transfers: TransferenciaDashboard[];
  distributions: DistribuicaoDashboard[];
  bagWeightKg?: number | null;
}

export interface GraficosDashboard {
  consumption: { month: string; kg: number; bags: number }[];
  headcount: { month: string; animais: number; lotes: number }[];
  planVsActual: { month: string; meta: number | null; realizado: number | null }[];
  retiroDistribution: { nome: string; kg: number; fill: string }[];
}

const CORES_RETIRO = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--signal)', 'var(--accent)'];

export function calcularGraficosDashboard(dados: DadosGraficos, agora: Date = new Date()): GraficosDashboard {
  const meses = mesesDoGrafico(agora);
  const inicioJanela = meses[0].inicio;
  const fimJanela = meses[meses.length - 1].fim;
  const pesoSaco = dados.bagWeightKg || PESO_SACO_PADRAO_KG;

  // Só a janela de 12 meses (um cache antigo pode trazer mais).
  const naJanela = dados.distributions.filter((d) => {
    if (!d.delivery_date) return false;
    const data = new Date(d.delivery_date);
    return data >= inicioJanela && data <= fimJanela;
  });

  const consumption = meses.map((m) => {
    let kg = 0;
    let bags = 0;
    for (const d of naJanela) {
      const data = new Date(d.delivery_date);
      if (data >= m.inicio && data <= m.fim) {
        kg += d.amount_delivered_kg || 0;
        bags += sacosDaDistribuicao(d, pesoSaco);
      }
    }
    return { month: m.rotulo, kg, bags };
  });

  // Efetivo de cada mês: média de animais por dia (reconstruída), não o de hoje.
  const transferenciasPorLote = new Map(dados.lots.map((l) => [l.id, transferenciasDoLote(l, dados.transfers)]));
  const headcount = meses.map((m) => {
    const numDias = Math.max(1, Math.round((m.fim.getTime() - m.inicio.getTime()) / 86_400_000));
    let diasAnimal = 0;
    let lotes = 0;
    for (const lote of dados.lots) {
      const dias = diasAnimalDoLote(lote, transferenciasPorLote.get(lote.id) ?? [], m.inicio, m.fim);
      if (dias > 0) lotes++;
      diasAnimal += dias;
    }
    return { month: m.rotulo, animais: Math.round(diasAnimal / numDias), lotes };
  });

  const planVsActual = meses.map((m) => {
    const r = resumoConsumo({ ...dados, distributions: naJanela }, m.inicio, m.fim, agora);
    return { month: m.rotulo, meta: r.metaG, realizado: r.realizadoG };
  });

  const porRetiro = new Map<string, number>();
  for (const d of naJanela) {
    const nome = d.retiro_nome || 'Desconhecido';
    porRetiro.set(nome, (porRetiro.get(nome) || 0) + (d.amount_delivered_kg || 0));
  }
  const retiroDistribution = Array.from(porRetiro.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([nome, kg], i) => ({ nome, kg, fill: CORES_RETIRO[i % CORES_RETIRO.length] }));

  return { consumption, headcount, planVsActual, retiroDistribution };
}
