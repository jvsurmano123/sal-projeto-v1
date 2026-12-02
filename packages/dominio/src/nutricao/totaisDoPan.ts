import { paraCentavos, reaisDeCentavos, type Reais } from '../compartilhado/dinheiro.ts';
import { MESES_DO_ANO, type MesDoAno } from '../compartilhado/mesDoAno.ts';
import type { CategoriaAnimal } from '../rebanho/categoriaAnimal.ts';
import { diasDoMes } from './diasDoMes.ts';
import {
  quilosDaCelula,
  type CalculoDoPan,
  type CelulaPlanejada,
  type TotalDoSuplemento,
  type VersaoDoPan,
} from './pan.ts';
import { paraGramas, quilosDeGramas, type Quilos } from './quilos.ts';

export type TotalSomado = {
  readonly quilos: Quilos;
  readonly custoConhecido: Reais;
  readonly temSuplementoSemPreco: boolean;
};

export type TotalDoMes = TotalSomado & { readonly mes: MesDoAno };

export type TotalDaCategoria = {
  readonly categoria: CategoriaAnimal;
  readonly mediaDeCabecas: number;
  readonly quilos: Quilos;
};

function somarTotais(totais: ReadonlyArray<TotalDoSuplemento>): TotalSomado {
  const gramas = totais.reduce((soma, { quilos }) => soma + paraGramas(quilos), 0);
  const centavos = totais.reduce(
    (soma, { custo }) => (typeof custo === 'number' ? soma + paraCentavos(custo) : soma),
    0,
  );
  return {
    quilos: quilosDeGramas(gramas),
    custoConhecido: reaisDeCentavos(centavos),
    temSuplementoSemPreco: totais.some(({ custo }) => typeof custo !== 'number'),
  };
}

export function totaisDosMeses(calculo: CalculoDoPan): ReadonlyArray<TotalDoMes> {
  const meses = [...new Set(calculo.meses.map(({ mes }) => mes))];
  return meses.map((mes) => ({ mes, ...somarTotais(calculo.meses.filter((quantidade) => quantidade.mes === mes)) }));
}

export function totalDoAno(calculo: CalculoDoPan): TotalSomado {
  return somarTotais(calculo.totaisDoAno);
}

function gramasDaCategoria(ano: number, celulas: ReadonlyArray<CelulaPlanejada>): number {
  return celulas.reduce(
    (soma, { mes, cabecas, celula }) =>
      celula.tipo === 'suplemento'
        ? soma + paraGramas(quilosDaCelula(cabecas, celula.consumo, diasDoMes(ano, mes)))
        : soma,
    0,
  );
}

export function totaisDasCategorias(versao: VersaoDoPan): ReadonlyArray<TotalDaCategoria> {
  const categorias = [...new Set(versao.celulas.map(({ categoria }) => categoria))];
  return categorias.map((categoria) => {
    const daCategoria = versao.celulas.filter((celula) => celula.categoria === categoria);
    const cabecas = daCategoria.reduce((soma, celula) => soma + celula.cabecas, 0);
    return {
      categoria,
      mediaDeCabecas: cabecas / MESES_DO_ANO,
      quilos: quilosDeGramas(gramasDaCategoria(versao.ano, daCategoria)),
    };
  });
}
