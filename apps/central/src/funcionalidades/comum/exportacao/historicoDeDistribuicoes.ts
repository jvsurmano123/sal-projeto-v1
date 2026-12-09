import { abasDoConsumo, abasDosDesvios } from './desviosEConsumoDoHistorico.ts';
import { nomeDeAbaUnico, type AbaDaPlanilha } from './planilha.ts';

export type QualidadeDoCocho = 'boa' | 'ruim' | 'sem_dado';

export type LancamentoNormalizado = {
  readonly id: string;
  readonly dia: string;
  readonly registradoEm: string;
  readonly retiro: string;
  readonly pasto: string;
  readonly lote: string | null;
  readonly cabecas: number | null;
  readonly metaEmGramas: number | null;
  readonly sacosNoCocho: number;
  readonly sacosNoReservatorio: number;
  readonly sacosAntes: number | null;
  readonly pesoDoSacoKg: number | null;
  readonly pesoKg: number | null;
  readonly cocho: QualidadeDoCocho;
  readonly lancadoPor: string;
  readonly desvio: string;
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

export type HistoricoParaPlanilha = {
  readonly resumo: ResumoDoHistorico;
  readonly lancamentos: ReadonlyArray<LancamentoNormalizado>;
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

function abasDoResumo(resumo: ResumoDoHistorico): AbaDaPlanilha {
  return {
    nome: ABAS_FIXAS[0] ?? 'Resumo executivo',
    colunas: [
      { titulo: 'Indicador', largura: 32 },
      { titulo: 'Valor', largura: 48 },
    ],
    linhas: [
      ['Período', resumo.periodo],
      ['Total de sacos', resumo.totalDeSacos],
      ['Carga total (kg)', resumo.totalKg],
      ['Peso do saco (kg)', resumo.pesoDoSacoKg],
      ['Pastos atendidos', resumo.pastosAtendidos],
      ['Pastos no total', resumo.pastosTotal],
      ['Pastos sem distribuição', resumo.pastosSemDistribuicao.join(', ')],
      ['Lançamentos com cocho ruim', resumo.lancamentosComCochoRuim],
      ['Atualizado às', resumo.atualizadoAs],
    ],
  };
}

function abasDaLogistica(lancamentos: ReadonlyArray<LancamentoNormalizado>): AbaDaPlanilha {
  return {
    nome: ABAS_FIXAS[1] ?? 'Logística',
    colunas: [
      { titulo: 'Data/hora', largura: 20 },
      { titulo: 'Retiro', largura: 18 },
      { titulo: 'Pasto', largura: 20 },
      { titulo: 'Cocho (SC)', largura: 12 },
      { titulo: 'Res. adic.', largura: 12 },
      { titulo: 'Total (SC)', largura: 12 },
      { titulo: 'Peso (kg)', largura: 12 },
      { titulo: 'Entregue por', largura: 22 },
    ],
    linhas: lancamentos.map((lancamento) => [
      horaCurta(lancamento.registradoEm),
      lancamento.retiro,
      lancamento.pasto,
      lancamento.sacosNoCocho,
      lancamento.sacosNoReservatorio,
      lancamento.sacosNoCocho + lancamento.sacosNoReservatorio,
      lancamento.pesoKg,
      lancamento.lancadoPor,
    ]),
  };
}

function abasPorRetiro(
  resumo: ResumoDoHistorico,
  lancamentos: ReadonlyArray<LancamentoNormalizado>,
): ReadonlyArray<AbaDaPlanilha> {
  const usados = new Set(ABAS_FIXAS.map((nome) => nome.toLocaleLowerCase('pt-BR')));
  return resumo.retiros.flatMap((retiro) => {
    const doRetiro = lancamentos.filter((lancamento) => lancamento.retiro === retiro);
    if (doRetiro.length === 0) return [];
    return [
      {
        nome: nomeDeAbaUnico(retiro, usados),
        colunas: [
          { titulo: 'Data', largura: 20 },
          { titulo: 'Pasto', largura: 22 },
          { titulo: 'Sacos', largura: 10 },
          { titulo: 'Qual. cocho', largura: 12 },
          { titulo: 'Usuário', largura: 22 },
        ],
        linhas: doRetiro.map((lancamento) => [
          horaCurta(lancamento.registradoEm),
          lancamento.pasto,
          lancamento.sacosNoCocho + lancamento.sacosNoReservatorio,
          QUALIDADE[lancamento.cocho],
          lancamento.lancadoPor,
        ]),
      },
    ];
  });
}

export function abasDoHistoricoDeDistribuicoes(historico: HistoricoParaPlanilha): ReadonlyArray<AbaDaPlanilha> {
  const { resumo, lancamentos } = historico;
  return [
    abasDoResumo(resumo),
    abasDaLogistica(lancamentos),
    abasDosDesvios(lancamentos, resumo.diasDoPeriodo),
    abasDoConsumo(lancamentos),
    ...abasPorRetiro(resumo, lancamentos),
  ];
}

export function nomeDaPlanilhaDoHistorico(periodo: string): string {
  return `distribuicoes-${periodo.replaceAll(/[^\d]+/g, '-').replace(/-+$/, '')}.xlsx`;
}
