import type { DiaDaFazenda, Instante } from '../compartilhado/datas.ts';
import type { IdDeEvento } from '../compartilhado/ids.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export const VERSAO_REGRA_DO_LIVRO_DE_EVENTOS = 1;

export type CabecalhoDoEvento = {
  readonly id: IdDeEvento;
  readonly diaDoFato: DiaDaFazenda;
  readonly registradoEm: Instante;
  readonly autorId: string;
};

export type FatoNoLivro<F> = { readonly tipo: 'fato'; readonly cabecalho: CabecalhoDoEvento; readonly fato: F };

export type CorrecaoNoLivro<F> = {
  readonly tipo: 'correcao';
  readonly cabecalho: CabecalhoDoEvento;
  readonly corrige: IdDeEvento;
  readonly fato: F;
};

export type AnulacaoNoLivro = {
  readonly tipo: 'anulacao';
  readonly cabecalho: CabecalhoDoEvento;
  readonly anula: IdDeEvento;
};

export type EventoNoLivro<F> = FatoNoLivro<F> | CorrecaoNoLivro<F> | AnulacaoNoLivro;

export type LivroDeEventos<F> = ReadonlyArray<EventoNoLivro<F>>;

export type FatoQueConta<F> = {
  readonly eventoOriginalId: IdDeEvento;
  readonly cabecalho: CabecalhoDoEvento;
  readonly fato: F;
};

export type ErroDoLivro =
  | { readonly codigo: 'evento_nao_encontrado'; readonly id: IdDeEvento }
  | { readonly codigo: 'evento_anulado'; readonly id: IdDeEvento };

export type EventoRecusado<E> = { readonly eventoId: IdDeEvento; readonly erro: E };

export type FotoRefeita<Foto, E> = {
  readonly foto: Foto;
  readonly recusados: ReadonlyArray<EventoRecusado<E>>;
  readonly versaoDaRegra: typeof VERSAO_REGRA_DO_LIVRO_DE_EVENTOS;
};

export type AplicarFato<Foto, F, E> = (foto: Foto, fato: F, cabecalho: CabecalhoDoEvento) => Resultado<Foto, E>;

export const LIVRO_VAZIO: LivroDeEventos<never> = [];

type Indice<F> = ReadonlyMap<IdDeEvento, EventoNoLivro<F>>;

export function registrarEvento<F>(
  livro: LivroDeEventos<F>,
  registro: Omit<FatoNoLivro<F>, 'tipo'>,
): LivroDeEventos<F> {
  if (jaRegistrado(livro, registro.cabecalho.id)) {
    return livro;
  }
  return [...livro, { tipo: 'fato', ...registro }];
}

export function corrigirEvento<F>(
  livro: LivroDeEventos<F>,
  correcao: Omit<CorrecaoNoLivro<F>, 'tipo'>,
): Resultado<LivroDeEventos<F>, ErroDoLivro> {
  return acrescentarSobre(livro, correcao.corrige, { tipo: 'correcao', ...correcao });
}

export function anularEvento<F>(
  livro: LivroDeEventos<F>,
  anulacao: Omit<AnulacaoNoLivro, 'tipo'>,
): Resultado<LivroDeEventos<F>, ErroDoLivro> {
  return acrescentarSobre(livro, anulacao.anula, { tipo: 'anulacao', ...anulacao });
}

export function fatosQueContam<F>(livro: LivroDeEventos<F>): ReadonlyArray<FatoQueConta<F>> {
  const indice = indexar(livro);
  const anulados = new Set(
    livro.flatMap((registro) => (registro.tipo === 'anulacao' ? [raizDe(indice, registro.anula)] : [])),
  );
  const vigentes = new Map<IdDeEvento, FatoQueConta<F>>();
  for (const registro of livro.filter(ehFatoOuCorrecao)) {
    const raiz = raizDe(indice, registro.cabecalho.id);
    if (raiz !== undefined && !anulados.has(raiz) && substitui(registro, vigentes.get(raiz))) {
      vigentes.set(raiz, { eventoOriginalId: raiz, cabecalho: registro.cabecalho, fato: registro.fato });
    }
  }
  return [...vigentes.values()].sort((a, b) => compararCabecalhos(a.cabecalho, b.cabecalho));
}

export function refazerFoto<Foto, F, E>(
  livro: LivroDeEventos<F>,
  fotoInicial: Foto,
  aplicar: AplicarFato<Foto, F, E>,
): FotoRefeita<Foto, E> {
  return fatosQueContam(livro).reduce<FotoRefeita<Foto, E>>(
    (refeita, { cabecalho, fato }) => {
      const aplicado = aplicar(refeita.foto, fato, cabecalho);
      if (!aplicado.ok) {
        return { ...refeita, recusados: [...refeita.recusados, { eventoId: cabecalho.id, erro: aplicado.erro }] };
      }
      return { ...refeita, foto: aplicado.valor };
    },
    { foto: fotoInicial, recusados: [], versaoDaRegra: VERSAO_REGRA_DO_LIVRO_DE_EVENTOS },
  );
}

function acrescentarSobre<F>(
  livro: LivroDeEventos<F>,
  alvo: IdDeEvento,
  registro: CorrecaoNoLivro<F> | AnulacaoNoLivro,
): Resultado<LivroDeEventos<F>, ErroDoLivro> {
  if (jaRegistrado(livro, registro.cabecalho.id)) {
    return sucesso(livro);
  }
  const indice = indexar(livro);
  const raiz = raizDe(indice, alvo);
  if (raiz === undefined) {
    return falha({ codigo: 'evento_nao_encontrado', id: alvo });
  }
  if (livro.some((existente) => existente.tipo === 'anulacao' && raizDe(indice, existente.anula) === raiz)) {
    return falha({ codigo: 'evento_anulado', id: alvo });
  }
  return sucesso([...livro, registro]);
}

function ehFatoOuCorrecao<F>(registro: EventoNoLivro<F>): registro is FatoNoLivro<F> | CorrecaoNoLivro<F> {
  return registro.tipo !== 'anulacao';
}

function jaRegistrado<F>(livro: LivroDeEventos<F>, id: IdDeEvento): boolean {
  return livro.some((registro) => registro.cabecalho.id === id);
}

function indexar<F>(livro: LivroDeEventos<F>): Indice<F> {
  return new Map(livro.map((registro) => [registro.cabecalho.id, registro]));
}

function raizDe<F>(indice: Indice<F>, id: IdDeEvento): IdDeEvento | undefined {
  const registro = indice.get(id);
  if (registro === undefined || registro.tipo === 'anulacao') {
    return undefined;
  }
  return registro.tipo === 'fato' ? registro.cabecalho.id : raizDe(indice, registro.corrige);
}

function substitui<F>(registro: FatoNoLivro<F> | CorrecaoNoLivro<F>, atual: FatoQueConta<F> | undefined): boolean {
  return atual === undefined || registro.cabecalho.id > atual.cabecalho.id;
}

function compararCabecalhos(a: CabecalhoDoEvento, b: CabecalhoDoEvento): number {
  if (a.diaDoFato !== b.diaDoFato) {
    return a.diaDoFato < b.diaDoFato ? -1 : 1;
  }
  return a.id < b.id ? -1 : 1;
}
