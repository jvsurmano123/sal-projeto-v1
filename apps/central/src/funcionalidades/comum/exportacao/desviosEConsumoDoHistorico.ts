import { dataCurta, diasEntre, type LancamentoNormalizado } from './historicoDeDistribuicoes.ts';
import type { AbaDaPlanilha } from './planilha.ts';

type LinhaDeDesvio = {
  readonly lancamento: LancamentoNormalizado;
  readonly esperadoG: number;
  readonly realizadoG: number;
  readonly desvio: number;
};

function desviosPorLote(
  lancamentos: ReadonlyArray<LancamentoNormalizado>,
  diasDoPeriodo: number,
): ReadonlyArray<LinhaDeDesvio> {
  const porLote = new Map<string, ReadonlyArray<LancamentoNormalizado>>();
  lancamentos.forEach((lancamento) => {
    if (lancamento.lote === null) return;
    const atual = porLote.get(lancamento.lote) ?? [];
    porLote.set(lancamento.lote, [...atual, lancamento]);
  });
  return [...porLote.values()].flatMap((doLote) => {
    const primeiro = doLote[0];
    if (primeiro === undefined || primeiro.cabecas === null || primeiro.metaEmGramas === null) return [];
    const diasAnimal = primeiro.cabecas * diasDoPeriodo;
    if (diasAnimal <= 0) return [];
    const entregueKg = doLote.reduce((soma, lancamento) => soma + (lancamento.pesoKg ?? 0), 0);
    const realizadoG = (entregueKg * 1000) / diasAnimal;
    return [
      {
        lancamento: primeiro,
        esperadoG: primeiro.metaEmGramas,
        realizadoG,
        desvio: (realizadoG - primeiro.metaEmGramas) / primeiro.metaEmGramas,
      },
    ];
  });
}

export function abasDosDesvios(
  lancamentos: ReadonlyArray<LancamentoNormalizado>,
  diasDoPeriodo: number,
): AbaDaPlanilha {
  return {
    nome: 'Desvios',
    colunas: [
      { titulo: 'Retiro', largura: 18 },
      { titulo: 'Pasto', largura: 20 },
      { titulo: 'Lote', largura: 20 },
      { titulo: 'Cab', largura: 8 },
      { titulo: 'Dias', largura: 8 },
      { titulo: 'Esp. (g)', largura: 10 },
      { titulo: 'Real. (g)', largura: 10 },
      { titulo: 'Desvio (%)', largura: 12 },
      { titulo: 'Análise visual', largura: 18 },
    ],
    linhas: desviosPorLote(lancamentos, diasDoPeriodo).map(({ lancamento, esperadoG, realizadoG, desvio }) => [
      lancamento.retiro,
      lancamento.pasto,
      lancamento.lote,
      lancamento.cabecas,
      diasDoPeriodo,
      Math.round(esperadoG),
      Math.round(realizadoG),
      Number((desvio * 100).toFixed(1)),
      `${desvio > 0 ? '+' : ''}${(desvio * 100).toFixed(1)}%`,
    ]),
  };
}

type ConsumoDoReservatorio = {
  readonly retiro: string;
  readonly pasto: string;
  readonly anterior: string;
  readonly atual: string;
  readonly dias: number;
  readonly saldoAnterior: number;
  readonly saldoAtual: number;
  readonly consumo: number;
  readonly consumoDiario: number;
};

function consumoDoReservatorio(
  lancamentos: ReadonlyArray<LancamentoNormalizado>,
): ReadonlyArray<ConsumoDoReservatorio> {
  const porPasto = new Map<string, ReadonlyArray<LancamentoNormalizado>>();
  lancamentos
    .filter((lancamento) => lancamento.sacosAntes !== null)
    .forEach((lancamento) => {
      const atual = porPasto.get(lancamento.pasto) ?? [];
      porPasto.set(lancamento.pasto, [...atual, lancamento]);
    });
  return [...porPasto.values()].flatMap((doPasto) => {
    const ordenados = [...doPasto].sort((a, b) => a.registradoEm.localeCompare(b.registradoEm));
    return ordenados.slice(1).map((atual, indice) => {
      const anterior = ordenados[indice];
      const saldoAnterior = (anterior?.sacosAntes ?? 0) + (anterior?.sacosNoReservatorio ?? 0);
      const saldoAtual = atual.sacosAntes ?? 0;
      const consumo = saldoAnterior - saldoAtual;
      const dias = anterior === undefined ? 1 : diasEntre(anterior.registradoEm, atual.registradoEm);
      return {
        retiro: atual.retiro,
        pasto: atual.pasto,
        anterior: anterior?.registradoEm ?? '',
        atual: atual.registradoEm,
        dias,
        saldoAnterior,
        saldoAtual,
        consumo,
        consumoDiario: consumo / dias,
      };
    });
  });
}

export function abasDoConsumo(lancamentos: ReadonlyArray<LancamentoNormalizado>): AbaDaPlanilha {
  return {
    nome: 'Consumo bomba',
    colunas: [
      { titulo: 'Retiro', largura: 18 },
      { titulo: 'Pasto', largura: 20 },
      { titulo: 'Data anterior', largura: 16 },
      { titulo: 'Data atual', largura: 16 },
      { titulo: 'Dias', largura: 8 },
      { titulo: 'Saldo anterior (SC)', largura: 18 },
      { titulo: 'Saldo atual (SC)', largura: 16 },
      { titulo: 'Consumo (SC)', largura: 14 },
      { titulo: 'Cons. diário (SC)', largura: 16 },
    ],
    linhas: consumoDoReservatorio(lancamentos).map((linha) => [
      linha.retiro,
      linha.pasto,
      dataCurta(linha.anterior),
      dataCurta(linha.atual),
      linha.dias,
      linha.saldoAnterior,
      linha.saldoAtual,
      linha.consumo,
      Number(linha.consumoDiario.toFixed(2)),
    ]),
  };
}
