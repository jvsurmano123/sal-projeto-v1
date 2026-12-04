import type { EntradaDoFechamento, LinhaDoLoteDoFechamento } from './tiposDoFechamento.ts';
import type { Categoria } from './tiposDoFechamento.ts';
import { categoriasDoLote } from './categoriasDoFechamento.ts';
import { lerNumero, lerRegistro, lerTexto } from '../cliente-rebanho/payloadDoEvento.ts';

export type KgPorCategoria = { total: number; readonly porLote: Map<string, number> };

function pesoDoSaco(entrada: EntradaDoFechamento, suplementoId: string | null | undefined): number {
  const doPan = entrada.pan?.versao.suplementos.find(({ suplemento }) => suplemento === suplementoId)?.pesoDoSaco;
  return typeof doPan === 'number' ? doPan : entrada.pesoDoSacoPadrao;
}

function cochoDoEvento(lote: LinhaDoLoteDoFechamento, cochoId: string | undefined, suplementoId: string | undefined) {
  return (
    lote.lote_cocho.find((candidato) => candidato.cocho_id === cochoId) ??
    lote.lote_cocho.find((candidato) => candidato.suplemento_id === suplementoId)
  );
}

function cabecasDaCategoria(lote: LinhaDoLoteDoFechamento, categoriaId: string): number {
  return lote.lote_composicao
    .filter((linha) => linha.categoria_animal?.id === categoriaId)
    .reduce((total, linha) => total + linha.cabecas, 0);
}

type DistribuicaoDoEvento = {
  readonly lote: LinhaDoLoteDoFechamento;
  readonly categorias: ReadonlyArray<Categoria>;
  readonly quilos: number;
};

function distribuicaoDoEvento(entrada: EntradaDoFechamento, payload: unknown): DistribuicaoDoEvento | undefined {
  const registro = lerRegistro(payload);
  const loteId = lerTexto(registro?.['loteId']);
  const cochoId = lerTexto(registro?.['cochoId']);
  const suplementoId = lerTexto(registro?.['suplementoId']);
  const sacos = lerNumero(registro?.['sacos']) ?? 0;
  const lote = entrada.lotes.find((candidato) => candidato.id === loteId);
  if (lote === undefined || sacos <= 0) return undefined;
  const atendidas = cochoDoEvento(lote, cochoId, suplementoId)?.categorias_atendidas ?? [];
  const categorias = categoriasDoLote(lote).filter(
    (categoria) => atendidas.length === 0 || atendidas.includes(categoria.id),
  );
  return { lote, categorias, quilos: sacos * pesoDoSaco(entrada, suplementoId) };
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

export function distribuirDosEventos(entrada: EntradaDoFechamento): ReadonlyMap<string, KgPorCategoria> {
  const porCategoria = new Map<string, KgPorCategoria>();
  for (const evento of entrada.eventos) {
    const distribuicao = distribuicaoDoEvento(entrada, evento.payload);
    if (distribuicao !== undefined) acumularDoEvento({ porCategoria, distribuicao });
  }
  return porCategoria;
}
