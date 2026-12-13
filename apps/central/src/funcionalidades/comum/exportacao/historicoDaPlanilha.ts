import { nomeDeAbaUnico } from './planilha.ts';

export type QualidadeDoCocho = 'boa' | 'ruim' | 'sem_dado';

export type LancamentoNormalizado = {
  readonly id: string;
  readonly dia: string;
  readonly registradoEm: string;
  readonly retiro: string;
  readonly pasto: string;
  readonly lote: string | null;
  readonly loteId?: string | null;
  readonly cabecas: number | null;
  readonly metaEmGramas: number | null;
  readonly sacosNoCocho: number;
  readonly sacosNoReservatorio: number;
  readonly sacosAntes: number | null;
  readonly pesoDoSacoKg: number | null;
  readonly pesoKg: number | null;
  readonly cocho: QualidadeDoCocho;
  readonly lancadoPor: string;
  readonly problemas: string;
};

export type ResumoDoHistorico = {
  readonly periodo: string;
  readonly pastosAtendidos: number;
  readonly pastosTotal: number;
  readonly pastosSemDistribuicao: ReadonlyArray<string>;
  readonly pesoDoSacoKg: number | null;
  readonly totalDeSacos: number;
  readonly totalKg: number;
  readonly atualizadoAs: string;
  readonly lancamentosComCochoRuim: number;
  readonly retiros: ReadonlyArray<string>;
  readonly diasDoPeriodo: number;
};

export type OrigemDaMeta = 'pan' | 'referencia';

export type MetaDoLoteNaPlanilha = { readonly gramasPorCabeca: number; readonly origem: OrigemDaMeta };

export type HistoricoParaPlanilha = {
  readonly resumo: ResumoDoHistorico;
  readonly lancamentos: ReadonlyArray<LancamentoNormalizado>;
  readonly anterioresDoReservatorio?: ReadonlyArray<LancamentoNormalizado>;
  readonly metasPorLote?: Readonly<Record<string, MetaDoLoteNaPlanilha>>;
  readonly animaisDiaPorLote?: Readonly<Record<string, number>>;
};

export const ABAS_FIXAS = ['Resumo executivo', 'Logística', 'Desvios', 'Consumo bomba'];

export const QUALIDADE: Readonly<Record<QualidadeDoCocho, string>> = {
  boa: 'Boa',
  ruim: 'Ruim',
  sem_dado: 'Sem dado',
};

export function horaCurta(instante: string): string {
  const data = new Date(instante);
  return Number.isNaN(data.getTime())
    ? ''
    : data.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
}

export function dataCurta(instante: string): string {
  const data = new Date(instante);
  return Number.isNaN(data.getTime()) ? '' : data.toLocaleDateString('pt-BR');
}

export function diasEntre(anterior: string, atual: string): number {
  const diferenca = new Date(atual).getTime() - new Date(anterior).getTime();
  return Math.max(1, Math.ceil(diferenca / 86_400_000));
}

export { nomeDeAbaUnico };
