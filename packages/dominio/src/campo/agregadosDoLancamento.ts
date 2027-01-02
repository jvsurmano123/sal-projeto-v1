import type { FatoDoCampo, FatoDoTipo, PayloadsDoCampo, TipoDeLancamento } from './lancamento.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';

export type FontesDosAgregados = Pick<PacoteDoCampo, 'formulas' | 'lotes' | 'calendarioSanitario' | 'tratos'>;

const lote = (id: string) => `lote:${id}`;
const pasto = (id: string) => `pasto:${id}`;
const insumo = (id: string) => `insumo:${id}`;
const suplemento = (id: string) => `suplemento:${id}`;

function daBatida(pacote: FontesDosAgregados, payload: PayloadsDoCampo['batida']) {
  const formula = pacote.formulas.find(({ id }) => id === payload.formulaVersaoId);
  return [
    suplemento(payload.suplementoId),
    ...(formula?.ingredientes ?? []).map(({ insumoId }) => insumo(insumoId)),
    ...payload.extras.map(({ insumoId }) => insumo(insumoId)),
  ];
}

function daTransferencia(pacote: FontesDosAgregados, payload: PayloadsDoCampo['transferencia']) {
  const origem = pacote.lotes.find(({ id }) => id === payload.loteId)?.pastoId;
  return [
    lote(payload.loteId),
    ...(origem === undefined || origem === null ? [] : [pasto(origem)]),
    ...payload.destinos.flatMap(({ pastoId, juntarComLoteId }) => [
      pasto(pastoId),
      ...(juntarComLoteId === null ? [] : [lote(juntarComLoteId)]),
    ]),
  ];
}

function doSanitario(pacote: FontesDosAgregados, payload: PayloadsDoCampo['aplicacao_sanitaria']) {
  const item = pacote.calendarioSanitario.find(({ id }) => id === payload.itemId);
  return [lote(payload.loteId), ...(item?.unidade === 'g' ? [insumo(item.produtoId)] : [])];
}

function doTrato(pacote: FontesDosAgregados, payload: PayloadsDoCampo['trato_executado']) {
  const trato = pacote.tratos.find(({ operacaoId }) => operacaoId === payload.operacaoId);
  return [pasto(payload.pastoId), ...(trato === undefined ? [] : [insumo(trato.insumoId)])];
}

type Agregados = {
  readonly [T in TipoDeLancamento]: (pacote: FontesDosAgregados, payload: PayloadsDoCampo[T]) => ReadonlyArray<string>;
};

const doLote = (_: FontesDosAgregados, { loteId }: { readonly loteId: string }) => [lote(loteId)];
const doPasto = (_: FontesDosAgregados, { pastoId }: { readonly pastoId: string }) => [pasto(pastoId)];
const doInsumo = (_: FontesDosAgregados, { insumoId }: { readonly insumoId: string }) => [insumo(insumoId)];

const AGREGADOS: Agregados = {
  distribuicao: (_, payload) => [lote(payload.loteId), suplemento(payload.suplementoId)],
  batida: daBatida,
  estoque_entrada: doInsumo,
  estoque_ajuste: doInsumo,
  estoque_baixa: (_, { itens }) => itens.map(({ insumoId }) => insumo(insumoId)),
  desmama: (_, { loteId, loteDestinoId }) => [lote(loteId), ...(loteDestinoId === null ? [] : [lote(loteDestinoId)])],
  nascimento: doLote,
  morte: doLote,
  pesagem: doLote,
  mudanca_categoria: doLote,
  venda: doLote,
  abate: doLote,
  transferencia: daTransferencia,
  compra: (_, { pastoId, loteId }) => [pasto(pastoId), ...(loteId === null ? [] : [lote(loteId)])],
  avaliacao_pasto: doPasto,
  vedacao: doPasto,
  chuva: (_, { retiroId }) => [`retiro:${retiroId}`],
  aplicacao_sanitaria: doSanitario,
  trato_executado: doTrato,
  acao_feita: (_, { acaoId }) => [`acao:${acaoId}`],
  acao_comentada: () => [],
  visita_aberta: () => [],
  roteiro_item: () => [],
  observacao: () => [],
  odometro_inicial: () => [],
  odometro_final: () => [],
  visita_encerrada: () => [],
  acao_gerada: () => [],
  acao_validada: (_, { acaoId }) => [`acao:${acaoId}`],
  acao_reaberta: (_, { acaoId }) => [`acao:${acaoId}`],
};

function agregadosDoFato<T extends TipoDeLancamento>(pacote: FontesDosAgregados, fato: FatoDoTipo<T>) {
  return AGREGADOS[fato.tipo](pacote, fato.payload);
}

export function agregadosDoLancamento(pacote: FontesDosAgregados, fato: FatoDoCampo): ReadonlyArray<string> {
  return [...new Set(agregadosDoFato(pacote, fato))].sort();
}

export function versoesConhecidas(pacote: PacoteDoCampo, fato: FatoDoCampo): Readonly<Record<string, number>> {
  return Object.fromEntries(
    agregadosDoLancamento(pacote, fato).map((agregado) => [agregado, pacote.versoes[agregado] ?? 0]),
  );
}
