import { marcar } from '../compartilhado/marca.ts';
import type { MesDoAno } from '../compartilhado/mesDoAno.ts';
import { CATEGORIA_A_REVISAR } from '../rebanho/categoriaAnimal.ts';
import type { ComposicaoDoLote } from '../rebanho/composicaoDoLote.ts';
import type { LoteNoBalanco } from './balancoForrageiro.ts';
import type { CurvaDeGanho } from './curvaDeGanho.ts';

export const MES_INICIAL_DO_BALANCO: MesDoAno = marcar<number, 'MesDoAno'>(1);

export type LotesNoBalancoDoAno = { readonly lotes: ReadonlyArray<LoteNoBalanco>; readonly cabecasARevisar: number };

export function lotesNoBalancoDoAno(composicao: ComposicaoDoLote, curva: CurvaDeGanho | null): LotesNoBalancoDoAno {
  const mesInicial = MES_INICIAL_DO_BALANCO;
  return {
    lotes: composicao.flatMap(({ categoria, cabecas, pesoMedio }) => {
      if (categoria === CATEGORIA_A_REVISAR) {
        return [];
      }
      return [
        pesoMedio === undefined
          ? { categoria, cabecas, curva, mesInicial }
          : { categoria, cabecas, pesoMedio, curva, mesInicial },
      ];
    }),
    cabecasARevisar: composicao
      .filter(({ categoria }) => categoria === CATEGORIA_A_REVISAR)
      .reduce((soma, { cabecas }) => soma + cabecas, 0),
  };
}
