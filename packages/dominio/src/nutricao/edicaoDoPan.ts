import { marcar } from '../compartilhado/marca.ts';
import type { Cabecas } from '../compartilhado/cabecas.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { CategoriaAnimal } from '../rebanho/categoriaAnimal.ts';
import {
  criarGramasPorCabecaDia,
  type ErroDeGramasPorCabecaDia,
  type GramasPorCabecaDia,
} from './gramasPorCabecaDia.ts';
import {
  rascunhoComRebanhoAtual,
  type CabecasDaCategoria,
  type CelulaDaCategoriaNoMes,
  type CelulaDoPan,
  type CelulaPlanejada,
  type SuplementoDaVersao,
  type VersaoDoPan,
} from './pan.ts';

export type ErroDoAnoDoPan = { readonly codigo: 'ano_do_pan_invalido'; readonly informado: number };

export type EdicaoDaCelula = CelulaDaCategoriaNoMes & { readonly celula: CelulaDoPan };

export type EdicaoDasCabecas = CelulaDaCategoriaNoMes & { readonly cabecas: Cabecas };

export type EscolhaDoSuplemento = {
  readonly suplemento: string;
  readonly consumoInformado?: number;
  readonly consumoDeReferencia: GramasPorCabecaDia | null;
};

export type ErroDaEscolhaDoSuplemento =
  ErroDeGramasPorCabecaDia | { readonly codigo: 'suplemento_sem_consumo_de_referencia'; readonly suplemento: string };

export type SuplementoEmUso = {
  readonly categoria: CategoriaAnimal;
  readonly suplemento: string;
  readonly consumoDeReferencia: GramasPorCabecaDia | null;
};

const SEM_CABECAS_PLANEJADAS = marcar<number, 'Cabecas'>(0);

const CELULA_VAZIA: CelulaDoPan = { tipo: 'vazia' };

function ehDaCelula(alvo: CelulaDaCategoriaNoMes): (celula: CelulaPlanejada) => boolean {
  return ({ categoria, mes }) => categoria === alvo.categoria && mes === alvo.mes;
}

function trocarCelula(
  versao: VersaoDoPan,
  nova: CelulaPlanejada,
  trocar: (atual: CelulaPlanejada) => CelulaPlanejada,
): VersaoDoPan {
  const daCelula = ehDaCelula(nova);
  const celulas = versao.celulas.some(daCelula)
    ? versao.celulas.map((celula) => (daCelula(celula) ? trocar(celula) : celula))
    : [...versao.celulas, nova];
  return { ...versao, celulas };
}

export function rascunhoEmBrancoDoPan(
  ano: number,
  rebanho: ReadonlyArray<CabecasDaCategoria>,
): Resultado<VersaoDoPan, ErroDoAnoDoPan> {
  if (!Number.isSafeInteger(ano) || ano < 1) {
    return falha({ codigo: 'ano_do_pan_invalido', informado: ano });
  }
  return sucesso({ ano, celulas: rascunhoComRebanhoAtual(rebanho), suplementos: [] });
}

export function editarCelulaDoPan(versao: VersaoDoPan, { categoria, mes, celula }: EdicaoDaCelula): VersaoDoPan {
  return trocarCelula(versao, { categoria, mes, cabecas: SEM_CABECAS_PLANEJADAS, celula }, (atual) => ({
    ...atual,
    celula,
  }));
}

export function editarCabecasPlanejadas(
  versao: VersaoDoPan,
  { categoria, mes, cabecas }: EdicaoDasCabecas,
): VersaoDoPan {
  return trocarCelula(versao, { categoria, mes, cabecas, celula: CELULA_VAZIA }, (atual) => ({ ...atual, cabecas }));
}

export function celulaComSuplemento({
  suplemento,
  consumoInformado,
  consumoDeReferencia,
}: EscolhaDoSuplemento): Resultado<CelulaDoPan, ErroDaEscolhaDoSuplemento> {
  if (consumoInformado === undefined) {
    return consumoDeReferencia === null
      ? falha({ codigo: 'suplemento_sem_consumo_de_referencia', suplemento })
      : sucesso({ tipo: 'suplemento', suplemento, consumo: consumoDeReferencia });
  }
  const consumo = criarGramasPorCabecaDia(consumoInformado);
  return consumo.ok ? sucesso({ tipo: 'suplemento', suplemento, consumo: consumo.valor }) : consumo;
}

export type UsoAtualDaCategoria =
  | { readonly tipo: 'suplemento'; readonly suplemento: string; readonly consumo: GramasPorCabecaDia }
  | { readonly tipo: 'sem_suplemento' }
  | { readonly tipo: 'varios_suplementos' }
  | { readonly tipo: 'sem_consumo_de_referencia'; readonly suplemento: string };

export function usoAtualDaCategoria(
  usos: ReadonlyArray<SuplementoEmUso>,
  categoria: CategoriaAnimal,
): UsoAtualDaCategoria {
  const daCategoria = usos.filter((uso) => uso.categoria === categoria);
  const [uso] = daCategoria;
  if (uso === undefined) return { tipo: 'sem_suplemento' };
  if (daCategoria.some(({ suplemento }) => suplemento !== uso.suplemento)) return { tipo: 'varios_suplementos' };
  if (uso.consumoDeReferencia === null) return { tipo: 'sem_consumo_de_referencia', suplemento: uso.suplemento };
  return { tipo: 'suplemento', suplemento: uso.suplemento, consumo: uso.consumoDeReferencia };
}

export function preencherComUsoAtual(versao: VersaoDoPan, usos: ReadonlyArray<SuplementoEmUso>): VersaoDoPan {
  const celulas = versao.celulas.map((planejada) => {
    const uso = usoAtualDaCategoria(usos, planejada.categoria);
    if (uso.tipo !== 'suplemento' || planejada.celula.tipo !== 'vazia') {
      return planejada;
    }
    return {
      ...planejada,
      celula: { tipo: 'suplemento', suplemento: uso.suplemento, consumo: uso.consumo },
    } as const;
  });
  return { ...versao, celulas };
}

export function suplementosDasCelulas(versao: VersaoDoPan): ReadonlyArray<string> {
  return [
    ...new Set(versao.celulas.flatMap(({ celula }) => (celula.tipo === 'suplemento' ? [celula.suplemento] : []))),
  ];
}

export function congelarSuplementos(versao: VersaoDoPan, suplementos: ReadonlyArray<SuplementoDaVersao>): VersaoDoPan {
  const usados = new Set(suplementosDasCelulas(versao));
  return { ...versao, suplementos: suplementos.filter(({ suplemento }) => usados.has(suplemento)) };
}

export type AlteracaoDaCelula = CelulaDaCategoriaNoMes & {
  readonly mudouCabecas: boolean;
  readonly mudouPlano: boolean;
};

function mesmoPlano(um: CelulaDoPan, outro: CelulaDoPan): boolean {
  if (um.tipo !== 'suplemento' || outro.tipo !== 'suplemento') return um.tipo === outro.tipo;
  return um.suplemento === outro.suplemento && um.consumo === outro.consumo;
}

export function celulasAlteradas(atual: VersaoDoPan, anterior: VersaoDoPan): ReadonlyArray<AlteracaoDaCelula> {
  return atual.celulas.flatMap((planejada) => {
    const antes = anterior.celulas.find(ehDaCelula(planejada));
    const mudouCabecas = planejada.cabecas !== (antes?.cabecas ?? SEM_CABECAS_PLANEJADAS);
    const mudouPlano = !mesmoPlano(planejada.celula, antes?.celula ?? CELULA_VAZIA);
    if (!mudouCabecas && !mudouPlano) return [];
    return [{ categoria: planejada.categoria, mes: planejada.mes, mudouCabecas, mudouPlano }];
  });
}
