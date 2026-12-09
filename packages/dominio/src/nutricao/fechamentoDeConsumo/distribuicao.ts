import { cabecasDaCategoria, categoriasDoLote } from './lote.ts';
import type { CategoriaDoFechamento, EntradaDoFechamentoDeConsumo, LoteDoFechamento } from './tipos.ts';

export type KgPorCategoria = { total: number; readonly porLote: Map<string, number> };

type DadosDoPayload = {
  readonly loteId: string | undefined;
  readonly cochoId: string | undefined;
  readonly suplementoId: string | undefined;
  readonly sacos: number;
};

type DistribuicaoDoEvento = {
  readonly lote: LoteDoFechamento;
  readonly categorias: ReadonlyArray<CategoriaDoFechamento>;
  readonly quilos: number;
};

function ehRegistro(valor: unknown): valor is Readonly<Record<string, unknown>> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function lerNumero(valor: unknown): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

function lerTexto(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : undefined;
}

function dadosDoPayload(payload: unknown): DadosDoPayload {
  const registro = ehRegistro(payload) ? payload : undefined;
  return {
    loteId: lerTexto(registro?.['loteId']),
    cochoId: lerTexto(registro?.['cochoId']),
    suplementoId: lerTexto(registro?.['suplementoId']),
    sacos: lerNumero(registro?.['sacos']) ?? 0,
  };
}

function pesoDoSaco(entrada: EntradaDoFechamentoDeConsumo, suplementoId: string | null): number {
  const doPan = entrada.pan?.suplementos.find(({ suplemento }) => suplemento === suplementoId)?.pesoDoSaco;
  return typeof doPan === 'number' ? doPan : entrada.pesoDoSacoPadrao;
}

function cochoDoEvento(lote: LoteDoFechamento, cochoId: string | undefined, suplementoId: string | undefined) {
  return (
    lote.cochos.find((candidato) => candidato.cochoId === cochoId) ??
    lote.cochos.find((candidato) => candidato.suplementoId === suplementoId)
  );
}

function categoriasDoEvento(
  lote: LoteDoFechamento,
  cochoId: string | undefined,
  suplementoId: string | undefined,
): ReadonlyArray<CategoriaDoFechamento> {
  const atendidas = cochoDoEvento(lote, cochoId, suplementoId)?.categoriasAtendidas ?? [];
  return categoriasDoLote(lote).filter((categoria) => atendidas.length === 0 || atendidas.includes(categoria.id));
}

function distribuicaoDoEvento(
  entrada: EntradaDoFechamentoDeConsumo,
  payload: unknown,
): DistribuicaoDoEvento | undefined {
  const campos = dadosDoPayload(payload);
  const lote = entrada.lotes.find((candidato) => candidato.id === campos.loteId);
  if (lote === undefined || campos.sacos <= 0) return undefined;
  return {
    lote,
    categorias: categoriasDoEvento(lote, campos.cochoId, campos.suplementoId),
    quilos: campos.sacos * pesoDoSaco(entrada, campos.suplementoId ?? null),
  };
}

function acumularDoEvento({
  porCategoria,
  distribuicao,
}: {
  readonly porCategoria: Map<string, KgPorCategoria>;
  readonly distribuicao: DistribuicaoDoEvento;
}) {
  const { lote, categorias, quilos } = distribuicao;
  const totalDeCabecas = categorias.reduce((total, categoria) => total + cabecasDaCategoria(lote, categoria.id), 0);
  if (totalDeCabecas === 0) return;
  for (const categoria of categorias) {
    const daCategoria = cabecasDaCategoria(lote, categoria.id);
    const atual = porCategoria.get(categoria.id) ?? { total: 0, porLote: new Map<string, number>() };
    const paraCategoria = (quilos * daCategoria) / totalDeCabecas;
    atual.total += paraCategoria;
    atual.porLote.set(lote.id, (atual.porLote.get(lote.id) ?? 0) + paraCategoria);
    porCategoria.set(categoria.id, atual);
  }
}

export function distribuirDosEventos(entrada: EntradaDoFechamentoDeConsumo): ReadonlyMap<string, KgPorCategoria> {
  const porCategoria = new Map<string, KgPorCategoria>();
  for (const evento of entrada.eventos) {
    const distribuicao = distribuicaoDoEvento(entrada, evento.payload);
    if (distribuicao !== undefined) acumularDoEvento({ porCategoria, distribuicao });
  }
  return porCategoria;
}
