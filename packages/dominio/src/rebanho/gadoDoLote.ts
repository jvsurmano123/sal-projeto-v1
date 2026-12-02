import type { Cabecas } from '../compartilhado/cabecas';
import { marcar } from '../compartilhado/marca';
import { KG_POR_UA } from '../compartilhado/unidadeAnimal';
import type { TabelaDeUaDeReferencia } from './categoriaAnimal';
import { somarCabecas, type ComposicaoDoLote } from './composicaoDoLote';
import type { OrigemDoPeso } from './pesoMedio';
import type { ParcelaDoPesoMedio } from './pesoMedioPonderado';
import { uaDoLote } from './uaDoLote';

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
