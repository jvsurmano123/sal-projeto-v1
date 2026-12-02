import { marcar, type Marca } from '../compartilhado/marca.ts';
import { KG_POR_UA } from '../compartilhado/unidadeAnimal.ts';
import { CATEGORIA_A_REVISAR, type TabelaDeUaDeReferencia } from './categoriaAnimal.ts';
import {
  avisosDaComposicao,
  type AvisoDoLote,
  type ComposicaoDoLote,
  type LinhaDaComposicao,
} from './composicaoDoLote.ts';
import { origemDaConta, type OrigemDoPeso } from './pesoMedio.ts';

export type UnidadesAnimais = Marca<number, 'UnidadesAnimais'>;

export type UaDoLote =
  | {
      readonly situacao: 'com_base';
      readonly unidadesAnimais: UnidadesAnimais;
      readonly origem: OrigemDoPeso;
      readonly avisos: ReadonlyArray<AvisoDoLote>;
    }
  | { readonly situacao: 'sem_base'; readonly avisos: ReadonlyArray<AvisoDoLote> };

type UaDaLinha = { readonly unidadesAnimais: number; readonly origem: OrigemDoPeso };

export function uaDoLote(composicao: ComposicaoDoLote, tabela: TabelaDeUaDeReferencia): UaDoLote {
  const avisos = avisosDaComposicao(composicao);
  const uaDasLinhas = composicao.flatMap((linha) => uaDaLinha(linha, tabela));
  if (uaDasLinhas.length < composicao.length) {
    return { situacao: 'sem_base', avisos };
  }
  return {
    situacao: 'com_base',
    unidadesAnimais: marcar<number, 'UnidadesAnimais'>(
      uaDasLinhas.reduce((total, ua) => total + ua.unidadesAnimais, 0),
    ),
    origem: origemDaConta('pesagem', ...uaDasLinhas.map((ua) => ua.origem)),
    avisos,
  };
}

function uaDaLinha(linha: LinhaDaComposicao, tabela: TabelaDeUaDeReferencia): ReadonlyArray<UaDaLinha> {
  if (linha.pesoMedio !== undefined) {
    return [{ unidadesAnimais: (linha.cabecas * linha.pesoMedio.quilos) / KG_POR_UA, origem: linha.pesoMedio.origem }];
  }
  if (linha.categoria === CATEGORIA_A_REVISAR) {
    return [];
  }
  return [{ unidadesAnimais: linha.cabecas * tabela[linha.categoria], origem: 'estimado' }];
}
