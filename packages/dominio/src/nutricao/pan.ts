import type { Cabecas } from '../compartilhado/cabecas.ts';
import { paraCentavos, reaisDeCentavos, type Reais } from '../compartilhado/dinheiro.ts';
import type { Dias } from '../compartilhado/dias.ts';
import { marcar, type Marca } from '../compartilhado/marca.ts';
import { MESES_DO_ANO, type MesDoAno } from '../compartilhado/mesDoAno.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { CategoriaAnimal } from '../rebanho/categoriaAnimal.ts';
import { SEM_PRECO, type CustoPorKg, type SemPreco } from './custoDoSuplemento.ts';
import { diasDoMes } from './diasDoMes.ts';
import type { GramasPorCabecaDia } from './gramasPorCabecaDia.ts';
import { GRAMAS_POR_QUILO, paraGramas, quilosDeGramas, type Quilos } from './quilos.ts';
import { sacosParaQuilos, somarSacos, type PesoDoSaco, type Sacos, type SemPesoDoSaco } from './sacos.ts';

export const VERSAO_REGRA_DO_PAN = 1;

export const SEM_CABECAS = { tipo: 'sem_cabecas' } as const;

export type SemCabecas = typeof SEM_CABECAS;

export type ReaisPorCabecaDia = Marca<number, 'ReaisPorCabecaDia'>;

export type CelulaDoPan =
  | { readonly tipo: 'suplemento'; readonly suplemento: string; readonly consumo: GramasPorCabecaDia }
  | { readonly tipo: 'sem_suplementacao' }
  | { readonly tipo: 'vazia' };

export type CelulaPlanejada = {
  readonly categoria: CategoriaAnimal;
  readonly mes: MesDoAno;
  readonly cabecas: Cabecas;
  readonly celula: CelulaDoPan;
};

export type SuplementoDaVersao = {
  readonly suplemento: string;
  readonly pesoDoSaco: PesoDoSaco | SemPesoDoSaco;
  readonly custoPorKg: CustoPorKg;
};

export type VersaoDoPan = {
  readonly ano: number;
  readonly celulas: ReadonlyArray<CelulaPlanejada>;
  readonly suplementos: ReadonlyArray<SuplementoDaVersao>;
};

export type TotalDoSuplemento = {
  readonly suplemento: string;
  readonly quilos: Quilos;
  readonly sacos: Sacos | SemPesoDoSaco;
  readonly custo: Reais | SemPreco;
};

export type QuantidadeDoMes = TotalDoSuplemento & { readonly mes: MesDoAno };

export type CalculoDoPan = {
  readonly versaoDaRegra: number;
  readonly meses: ReadonlyArray<QuantidadeDoMes>;
  readonly totaisDoAno: ReadonlyArray<TotalDoSuplemento>;
  readonly custoDoAno: Reais | SemPreco;
  readonly custoPorCabecaNoAno: Reais | SemPreco | SemCabecas;
};

export type CelulaDaCategoriaNoMes = { readonly categoria: CategoriaAnimal; readonly mes: MesDoAno };

export type ErroDoCalculoDoPan =
  | { readonly codigo: 'ano_do_pan_invalido'; readonly informado: number }
  | ({ readonly codigo: 'celula_repetida' } & CelulaDaCategoriaNoMes)
  | { readonly codigo: 'suplemento_sem_dados'; readonly suplemento: string };

export type ErroDePublicacaoDoPan =
  | ErroDoCalculoDoPan
  | { readonly codigo: 'celulas_vazias_com_cabecas'; readonly celulas: ReadonlyArray<CelulaDaCategoriaNoMes> };

export type DiferencaDoMes = { readonly mes: MesDoAno; readonly quilos: number };

export type DiferencaDoSuplemento = {
  readonly suplemento: string;
  readonly quilos: number;
  readonly custo: number | SemPreco;
  readonly meses: ReadonlyArray<DiferencaDoMes>;
};

export type CabecasDaCategoria = { readonly categoria: CategoriaAnimal; readonly cabecas: Cabecas };

const CELULA_VAZIA: CelulaDoPan = { tipo: 'vazia' };

const MESES: ReadonlyArray<MesDoAno> = Array.from({ length: MESES_DO_ANO }, (_, indice) =>
  marcar<number, 'MesDoAno'>(indice + 1),
);

function gramasDaCelula(cabecas: Cabecas, consumo: GramasPorCabecaDia, dias: Dias): number {
  return cabecas * consumo * dias;
}

export function quilosDaCelula(cabecas: Cabecas, consumo: GramasPorCabecaDia, dias: Dias): Quilos {
  return quilosDeGramas(gramasDaCelula(cabecas, consumo, dias));
}

export function custoPorCabecaDia(consumo: GramasPorCabecaDia, custoPorKg: CustoPorKg): ReaisPorCabecaDia | SemPreco {
  if (typeof custoPorKg !== 'number') {
    return SEM_PRECO;
  }
  return marcar<number, 'ReaisPorCabecaDia'>((consumo / GRAMAS_POR_QUILO) * custoPorKg);
}

function custoDosQuilos(quilos: Quilos, custoPorKg: CustoPorKg): Reais | SemPreco {
  return typeof custoPorKg === 'number' ? reaisDeCentavos(paraCentavos(quilos * custoPorKg)) : SEM_PRECO;
}

function somarCustos(custos: ReadonlyArray<Reais | SemPreco>): Reais | SemPreco {
  return custos.reduce<Reais | SemPreco>(
    (soma, custo) =>
      typeof soma === 'number' && typeof custo === 'number'
        ? reaisDeCentavos(paraCentavos(soma) + paraCentavos(custo))
        : SEM_PRECO,
    reaisDeCentavos(0),
  );
}

function chaveDaCelula({ categoria, mes }: CelulaDaCategoriaNoMes): string {
  return `${categoria}:${String(mes)}`;
}

function encontrarCelulaRepetida(celulas: ReadonlyArray<CelulaPlanejada>): CelulaPlanejada | undefined {
  const vistas = new Set<string>();
  return celulas.find((celula) => {
    const chave = chaveDaCelula(celula);
    const repetida = vistas.has(chave);
    vistas.add(chave);
    return repetida;
  });
}

function gramasDoSuplementoNoMes(versao: VersaoDoPan, suplemento: string, mes: MesDoAno): number {
  const dias = diasDoMes(versao.ano, mes);
  return versao.celulas.reduce(
    (total, { mes: mesDaCelula, cabecas, celula }) =>
      mesDaCelula === mes && celula.tipo === 'suplemento' && celula.suplemento === suplemento
        ? total + gramasDaCelula(cabecas, celula.consumo, dias)
        : total,
    0,
  );
}

function quantidadesDosMeses(versao: VersaoDoPan): ReadonlyArray<QuantidadeDoMes> {
  return MESES.flatMap((mes) =>
    versao.suplementos.flatMap(({ suplemento, pesoDoSaco, custoPorKg }) => {
      const gramas = gramasDoSuplementoNoMes(versao, suplemento, mes);
      if (gramas === 0) {
        return [];
      }
      const quilos = quilosDeGramas(gramas);
      return [
        {
          suplemento,
          mes,
          quilos,
          sacos: sacosParaQuilos(quilos, pesoDoSaco),
          custo: custoDosQuilos(quilos, custoPorKg),
        },
      ];
    }),
  );
}

function totaisDoAno(versao: VersaoDoPan, meses: ReadonlyArray<QuantidadeDoMes>): ReadonlyArray<TotalDoSuplemento> {
  return versao.suplementos.flatMap(({ suplemento }) => {
    const doSuplemento = meses.filter((quantidade) => quantidade.suplemento === suplemento);
    if (doSuplemento.length === 0) {
      return [];
    }
    return [
      {
        suplemento,
        quilos: quilosDeGramas(doSuplemento.reduce((total, { quilos }) => total + paraGramas(quilos), 0)),
        sacos: somarSacos(doSuplemento.map(({ sacos }) => sacos)),
        custo: somarCustos(doSuplemento.map(({ custo }) => custo)),
      },
    ];
  });
}

function custoPorCabecaNoAno(versao: VersaoDoPan, custoDoAno: Reais | SemPreco): Reais | SemPreco | SemCabecas {
  if (typeof custoDoAno !== 'number') {
    return SEM_PRECO;
  }
  const mediaMensalDeCabecas = versao.celulas.reduce((total, { cabecas }) => total + cabecas, 0) / MESES_DO_ANO;
  if (mediaMensalDeCabecas === 0) {
    return SEM_CABECAS;
  }
  return reaisDeCentavos(paraCentavos(custoDoAno / mediaMensalDeCabecas));
}

function validarVersao(versao: VersaoDoPan): ErroDoCalculoDoPan | undefined {
  if (!Number.isSafeInteger(versao.ano) || versao.ano < 1) {
    return { codigo: 'ano_do_pan_invalido', informado: versao.ano };
  }
  const repetida = encontrarCelulaRepetida(versao.celulas);
  if (repetida !== undefined) {
    return { codigo: 'celula_repetida', categoria: repetida.categoria, mes: repetida.mes };
  }
  const informados = new Set(versao.suplementos.map(({ suplemento }) => suplemento));
  const semDados = versao.celulas.find(
    ({ celula }) => celula.tipo === 'suplemento' && !informados.has(celula.suplemento),
  )?.celula;
  if (semDados?.tipo === 'suplemento') {
    return { codigo: 'suplemento_sem_dados', suplemento: semDados.suplemento };
  }
  return undefined;
}

export function calcularPan(versao: VersaoDoPan): Resultado<CalculoDoPan, ErroDoCalculoDoPan> {
  const erro = validarVersao(versao);
  if (erro !== undefined) {
    return falha(erro);
  }
  const meses = quantidadesDosMeses(versao);
  const totais = totaisDoAno(versao, meses);
  const custoDoAno = somarCustos(totais.map(({ custo }) => custo));
  return sucesso({
    versaoDaRegra: VERSAO_REGRA_DO_PAN,
    meses,
    totaisDoAno: totais,
    custoDoAno,
    custoPorCabecaNoAno: custoPorCabecaNoAno(versao, custoDoAno),
  });
}

export function celulasSemPlano(versao: VersaoDoPan): ReadonlyArray<CelulaDaCategoriaNoMes> {
  return versao.celulas
    .filter(({ cabecas, celula }) => cabecas > 0 && celula.tipo === 'vazia')
    .map(({ categoria, mes }) => ({ categoria, mes }));
}

export function validarPublicacaoDoPan(versao: VersaoDoPan): Resultado<CalculoDoPan, ErroDePublicacaoDoPan> {
  const calculado = calcularPan(versao);
  if (!calculado.ok) return calculado;
  const vazias = celulasSemPlano(versao);
  if (vazias.length > 0) {
    return falha({ codigo: 'celulas_vazias_com_cabecas', celulas: vazias });
  }
  return calculado;
}

export function rascunhoComRebanhoAtual(rebanho: ReadonlyArray<CabecasDaCategoria>): ReadonlyArray<CelulaPlanejada> {
  return rebanho.flatMap(({ categoria, cabecas }) =>
    MESES.map((mes) => ({ categoria, mes, cabecas, celula: CELULA_VAZIA })),
  );
}

function gramasNoMes(calculado: CalculoDoPan, suplemento: string, mes: MesDoAno): number {
  const quantidade = calculado.meses.find((doMes) => doMes.suplemento === suplemento && doMes.mes === mes);
  return quantidade === undefined ? 0 : paraGramas(quantidade.quilos);
}

function diferencaDeCusto(
  atual: TotalDoSuplemento | undefined,
  anterior: TotalDoSuplemento | undefined,
): number | SemPreco {
  const custoAtual = atual?.custo ?? reaisDeCentavos(0);
  const custoAnterior = anterior?.custo ?? reaisDeCentavos(0);
  if (typeof custoAtual !== 'number' || typeof custoAnterior !== 'number') {
    return SEM_PRECO;
  }
  return reaisDeCentavos(paraCentavos(custoAtual) - paraCentavos(custoAnterior));
}

export function compararComVersaoAnterior(
  atual: CalculoDoPan,
  anterior: CalculoDoPan,
): ReadonlyArray<DiferencaDoSuplemento> {
  const suplementos = [...new Set([...atual.totaisDoAno, ...anterior.totaisDoAno].map(({ suplemento }) => suplemento))];
  return suplementos.map((suplemento) => {
    const totalAtual = atual.totaisDoAno.find((total) => total.suplemento === suplemento);
    const totalAnterior = anterior.totaisDoAno.find((total) => total.suplemento === suplemento);
    const meses = MESES.flatMap((mes) => {
      const gramas = gramasNoMes(atual, suplemento, mes) - gramasNoMes(anterior, suplemento, mes);
      return gramas === 0 ? [] : [{ mes, quilos: gramas / GRAMAS_POR_QUILO }];
    });
    return {
      suplemento,
      quilos: (paraGramas(totalAtual?.quilos ?? 0) - paraGramas(totalAnterior?.quilos ?? 0)) / GRAMAS_POR_QUILO,
      custo: diferencaDeCusto(totalAtual, totalAnterior),
      meses,
    };
  });
}
