import { abasDoConsumo, abasDosDesvios } from './desviosEConsumoDoHistorico.ts';
import { ABAS_FIXAS, horaCurta, nomeDeAbaUnico, QUALIDADE } from './historicoDaPlanilha.ts';
import type { HistoricoParaPlanilha, LancamentoNormalizado, ResumoDoHistorico } from './historicoDaPlanilha.ts';
import type { AbaDaPlanilha } from './planilha.ts';

export type {
  HistoricoParaPlanilha,
  LancamentoNormalizado,
  QualidadeDoCocho,
  ResumoDoHistorico,
} from './historicoDaPlanilha.ts';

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
    abasDosDesvios({
      lancamentos,
      diasDoPeriodo: resumo.diasDoPeriodo,
      metas: historico.metasPorLote ?? {},
      animaisDiaPorLote: historico.animaisDiaPorLote ?? {},
    }),
    abasDoConsumo(lancamentos, historico.anterioresDoReservatorio ?? []),
    ...abasPorRetiro(resumo, lancamentos),
  ];
}

export function nomeDaPlanilhaDoHistorico(periodo: string): string {
  return `distribuicoes-${periodo.replaceAll(/[^\d]+/g, '-').replace(/-+$/, '')}.xlsx`;
}
