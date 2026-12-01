import type { Cabecas } from '../compartilhado/cabecas';
import { marcar } from '../compartilhado/marca';
import { CATEGORIA_A_REVISAR, type CategoriaDoLote } from './categoriaAnimal';
import type { PesoMedio } from './pesoMedio';

export type LinhaDaComposicao = {
  readonly categoria: CategoriaDoLote;
  readonly cabecas: Cabecas;
  readonly pesoMedio?: PesoMedio;
};

export type ComposicaoDoLote = ReadonlyArray<LinhaDaComposicao>;

export type AvisoDoLote = { readonly codigo: 'categoria_a_revisar'; readonly cabecas: Cabecas };

export function somarCabecas(linhas: ReadonlyArray<{ readonly cabecas: Cabecas }>): Cabecas {
  return marcar<number, 'Cabecas'>(linhas.reduce((total, linha) => total + linha.cabecas, 0));
}

export function avisosDaComposicao(composicao: ComposicaoDoLote): ReadonlyArray<AvisoDoLote> {
  const cabecas = somarCabecas(composicao.filter((linha) => linha.categoria === CATEGORIA_A_REVISAR));
  return cabecas > 0 ? [{ codigo: 'categoria_a_revisar', cabecas }] : [];
}
