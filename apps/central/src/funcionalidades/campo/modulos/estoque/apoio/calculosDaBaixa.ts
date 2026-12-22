import type { FatoDoCampo } from '@central/dominio';
import { quantidadePositiva } from './numeros.ts';
import { faltaEncurtar } from '../../../componentes/limiteDoTexto.ts';

export type ItemDaBaixa = { readonly insumoId: string; readonly quilos: string };

export type ValoresDaBaixa = { readonly itens: ReadonlyArray<ItemDaBaixa>; readonly motivo: string };

export function itensValidos(itens: ReadonlyArray<ItemDaBaixa>) {
  return itens.flatMap(({ insumoId, quilos }) => {
    const lido = quantidadePositiva(quilos);
    return lido === null ? [] : [{ insumoId, quilos: lido }];
  });
}

export function faltaNaBaixa({ itens, motivo }: ValoresDaBaixa): string | undefined {
  if (itensValidos(itens).length === 0) return 'Informe a quantidade';
  return motivo.trim() === '' ? 'Escreva o motivo da baixa' : faltaEncurtar(motivo);
}

export function fatoDaBaixa({ itens, motivo }: ValoresDaBaixa): FatoDoCampo {
  return { tipo: 'estoque_baixa', payload: { itens: itensValidos(itens), motivo: motivo.trim() } };
}
