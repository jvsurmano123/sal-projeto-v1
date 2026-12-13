import { calcularDesvioDoLote, type DesvioDeConsumo } from '@central/dominio';
import { dataCurta, diasEntre, type LancamentoNormalizado, type MetaDoLoteNaPlanilha } from './historicoDaPlanilha.ts';
import type { AbaDaPlanilha } from './planilha.ts';

type LinhaDeDesvio = {
  readonly lancamento: LancamentoNormalizado;
  readonly esperadoG: number;
  readonly realizadoG: number;
  readonly desvio: DesvioDeConsumo;
  readonly origemDaMeta: MetaDoLoteNaPlanilha['origem'];
};

function metaDoLote(
  metas: Readonly<Record<string, MetaDoLoteNaPlanilha>>,
  lote: string,
  lancamento: LancamentoNormalizado,
): MetaDoLoteNaPlanilha | undefined {
  const meta = metas[lote];
  if (meta !== undefined) return meta;
  return lancamento.metaEmGramas === null
    ? undefined
    : { gramasPorCabeca: lancamento.metaEmGramas, origem: 'referencia' };
}

function animaisDiaDoLancamento(
  lancamento: LancamentoNormalizado,
  animaisDiaPorLote: Readonly<Record<string, number>>,
): number | undefined {
  if (lancamento.loteId === null || lancamento.loteId === undefined) return undefined;
  return animaisDiaPorLote[lancamento.loteId];
}

type EntradaDosDesvios = {
  readonly lancamentos: ReadonlyArray<LancamentoNormalizado>;
  readonly diasDoPeriodo: number;
  readonly metas: Readonly<Record<string, MetaDoLoteNaPlanilha>>;
  readonly animaisDiaPorLote: Readonly<Record<string, number>>;
};

function desviosPorLote(entrada: EntradaDosDesvios): ReadonlyArray<LinhaDeDesvio> {
  const porLote = new Map<string, ReadonlyArray<LancamentoNormalizado>>();
  entrada.lancamentos.forEach((lancamento) => {
    if (lancamento.lote === null) return;
    const atual = porLote.get(lancamento.lote) ?? [];
    porLote.set(lancamento.lote, [...atual, lancamento]);
  });
  return [...porLote.values()].flatMap((doLote) => {
    const primeiro = doLote[0];
    if (primeiro === undefined || primeiro.cabecas === null || primeiro.lote === null) return [];
    const meta = metaDoLote(entrada.metas, primeiro.lote, primeiro);
    if (meta === undefined || meta.gramasPorCabeca <= 0) return [];
    const entregueKg = doLote.reduce((soma, lancamento) => soma + (lancamento.pesoKg ?? 0), 0);
    const animaisDia = animaisDiaDoLancamento(primeiro, entrada.animaisDiaPorLote);
    if (animaisDia === undefined || animaisDia <= 0) return [];
    const calculado = calcularDesvioDoLote({
      metaG: meta.gramasPorCabeca,
      animaisDia,
      entregueKg,
    });
    if (calculado === null) return [];
    return [
      {
        lancamento: primeiro,
        esperadoG: calculado.esperadoG,
        realizadoG: calculado.realizadoG,
        desvio: calculado.desvio,
        origemDaMeta: meta.origem,
      },
    ];
  });
}

export function abasDosDesvios(entrada: EntradaDosDesvios): AbaDaPlanilha {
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
    linhas: [
      ...desviosPorLote(entrada).map(({ lancamento, esperadoG, realizadoG, desvio, origemDaMeta }) => [
        lancamento.retiro,
        lancamento.pasto,
        lancamento.lote,
        lancamento.cabecas,
        entrada.diasDoPeriodo,
        Math.round(esperadoG),
        Math.round(realizadoG),
        desvio.percentual,
        origemDaMeta === 'pan' ? desvio.texto : `meta de referência · ${desvio.texto}`,
      ]),
      ['Animais-dia reconstruídos pelo livro de eventos; a coluna Cab é a composição atual'],
      ['Dias do período exportado'],
    ],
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

function porPastoComReservatorio(
  lancamentos: ReadonlyArray<LancamentoNormalizado>,
): ReadonlyMap<string, ReadonlyArray<LancamentoNormalizado>> {
  const porPasto = new Map<string, ReadonlyArray<LancamentoNormalizado>>();
  lancamentos
    .filter((lancamento) => lancamento.sacosAntes !== null)
    .forEach((lancamento) => {
      const atual = porPasto.get(lancamento.pasto) ?? [];
      porPasto.set(lancamento.pasto, [...atual, lancamento]);
    });
  return porPasto;
}

function ultimoAntesDoPeriodo(doPasto: ReadonlyArray<LancamentoNormalizado> | undefined): LancamentoNormalizado[] {
  const ultimo = [...(doPasto ?? [])].sort((a, b) => b.registradoEm.localeCompare(a.registradoEm))[0];
  return ultimo === undefined ? [] : [ultimo];
}

function consumoDoReservatorio(
  lancamentos: ReadonlyArray<LancamentoNormalizado>,
  anteriores: ReadonlyArray<LancamentoNormalizado>,
): ReadonlyArray<ConsumoDoReservatorio> {
  const anterioresPorPasto = porPastoComReservatorio(anteriores);
  return [...porPastoComReservatorio(lancamentos).entries()].flatMap(([pasto, doPasto]) => {
    const ordenados = [
      ...ultimoAntesDoPeriodo(anterioresPorPasto.get(pasto)),
      ...[...doPasto].sort((a, b) => a.registradoEm.localeCompare(b.registradoEm)),
    ];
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

export function abasDoConsumo(
  lancamentos: ReadonlyArray<LancamentoNormalizado>,
  anteriores: ReadonlyArray<LancamentoNormalizado>,
): AbaDaPlanilha {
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
    linhas: consumoDoReservatorio(lancamentos, anteriores).map((linha) => [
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
