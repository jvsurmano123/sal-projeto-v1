import type { Cabecas } from '../compartilhado/cabecas.ts';
import { marcar } from '../compartilhado/marca.ts';
import { KG_POR_UA } from '../compartilhado/unidadeAnimal.ts';
import type { TabelaDeUaDeReferencia } from './categoriaAnimal.ts';
import { somarCabecas, type ComposicaoDoLote } from './composicaoDoLote.ts';
import type { OrigemDoPeso } from './pesoMedio.ts';
import type { ParcelaDoPesoMedio } from './pesoMedioPonderado.ts';
import { uaDoLote } from './uaDoLote.ts';

export type GadoDoLote =
  | { readonly situacao: 'com_peso'; readonly gado: ParcelaDoPesoMedio }
  | { readonly situacao: 'sem_peso'; readonly cabecas: Cabecas }
  | { readonly situacao: 'sem_cabecas' };

export function gadoDoLote(composicao: ComposicaoDoLote, tabela: TabelaDeUaDeReferencia): GadoDoLote {
  const cabecas = somarCabecas(composicao);
  if (cabecas === 0) {
    return { situacao: 'sem_cabecas' };
  }
  const ua = uaDoLote(composicao, tabela);
  if (ua.situacao === 'sem_base') {
    return { situacao: 'sem_peso', cabecas };
  }
  const quilos = (ua.unidadesAnimais * KG_POR_UA) / cabecas;
  return {
    situacao: 'com_peso',
    gado: {
      cabecas,
      pesoMedio: marcar<{ readonly quilos: number; readonly origem: OrigemDoPeso }, 'PesoMedio'>({
        quilos,
        origem: ua.origem,
      }),
    },
  };
}
