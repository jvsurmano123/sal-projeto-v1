import type { Cabecas } from '../compartilhado/cabecas.ts';
import type { Fracao } from '../compartilhado/fracao.ts';
import { marcar } from '../compartilhado/marca.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { CATEGORIA_A_REVISAR, classeDaCategoria, type CategoriaDoLote } from './categoriaAnimal.ts';
import { avisosDaComposicao, somarCabecas, type AvisoDoLote, type ComposicaoDoLote } from './composicaoDoLote.ts';
import type { ClasseDeTamanhoDeLote, TamanhoMaximoDeLote } from './tamanhoMaximoDeLote.ts';

export type ClasseDoLote = {
  readonly classe: ClasseDeTamanhoDeLote | 'sem_classe';
  readonly avisos: ReadonlyArray<AvisoDoLote>;
};

export type TamanhoDoLote =
  | {
      readonly situacao: 'avaliado';
      readonly classe: ClasseDeTamanhoDeLote;
      readonly cabecas: Cabecas;
      readonly limite: Cabecas;
      readonly folga: number;
      readonly acimaDoLimite: boolean;
      readonly avisos: ReadonlyArray<AvisoDoLote>;
    }
  | { readonly situacao: 'sem_classe'; readonly cabecas: Cabecas; readonly avisos: ReadonlyArray<AvisoDoLote> };

export type LotesAdequados = {
  readonly percentual: Fracao;
  readonly abaixoDaMeta: boolean;
  readonly lotesAvaliados: number;
  readonly lotesAcimaDoLimite: number;
  readonly lotesSemClasse: number;
};

export type ErroDeLotesAdequados = { readonly codigo: 'sem_lotes_avaliados'; readonly lotesSemClasse: number };

type CategoriaComCabecas = { readonly categoria: CategoriaDoLote; readonly cabecas: Cabecas };

export function classeDoLote(composicao: ComposicaoDoLote): ClasseDoLote {
  const avisos = avisosDaComposicao(composicao);
  const dominante = categoriaComMaisCabecas(composicao);
  if (dominante === undefined || dominante === CATEGORIA_A_REVISAR) {
    return { classe: 'sem_classe', avisos };
  }
  return { classe: classeDaCategoria(dominante), avisos };
}

export function avaliarTamanhoDoLote(composicao: ComposicaoDoLote, tamanhoMaximo: TamanhoMaximoDeLote): TamanhoDoLote {
  const { classe, avisos } = classeDoLote(composicao);
  const cabecas = somarCabecas(composicao);
  if (classe === 'sem_classe') {
    return { situacao: 'sem_classe', cabecas, avisos };
  }
  const limite = tamanhoMaximo[classe];
  const folga = limite - cabecas;
  return { situacao: 'avaliado', classe, cabecas, limite, folga, acimaDoLimite: folga < 0, avisos };
}

export function percentualDeLotesAdequados(
  lotes: ReadonlyArray<TamanhoDoLote>,
  meta: Fracao,
): Resultado<LotesAdequados, ErroDeLotesAdequados> {
  const avaliados = lotes.flatMap((lote) => (lote.situacao === 'avaliado' ? [lote] : []));
  const lotesSemClasse = lotes.length - avaliados.length;
  if (avaliados.length === 0) {
    return falha({ codigo: 'sem_lotes_avaliados', lotesSemClasse });
  }
  const lotesAcimaDoLimite = avaliados.filter((lote) => lote.acimaDoLimite).length;
  const percentual = (avaliados.length - lotesAcimaDoLimite) / avaliados.length;
  return sucesso({
    percentual: marcar<number, 'Fracao'>(percentual),
    abaixoDaMeta: percentual < meta,
    lotesAvaliados: avaliados.length,
    lotesAcimaDoLimite,
    lotesSemClasse,
  });
}

function categoriaComMaisCabecas(composicao: ComposicaoDoLote): CategoriaDoLote | undefined {
  const categorias = [...new Set(composicao.map((linha) => linha.categoria))];
  return categorias.reduce<CategoriaComCabecas | undefined>((maior, categoria) => {
    const cabecas = somarCabecas(composicao.filter((linha) => linha.categoria === categoria));
    return maior === undefined || cabecas > maior.cabecas ? { categoria, cabecas } : maior;
  }, undefined)?.categoria;
}
