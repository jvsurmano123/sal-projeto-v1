import type {
  CategoriaDoCalendarioDaTelaDePlanos,
  CelulaDoCalendarioDaTelaDePlanos,
  DadosDoCalendarioSanitarioDaTelaDePlanos,
  ItemDoCalendarioDaTelaDePlanos,
} from '@central/aplicacao';
import { remapearCategoriasPeloCodigo } from '@central/dominio';

const MESES_DO_ANO = 12;
export const CATEGORIA_RETIRADA = 'categoria retirada do padrão';
const ERRO_DA_RETIRADA = 'Categoria retirada do padrão: copie para outra categoria ou remova.';
const EPOCAS_DO_ANO: DadosDoCalendarioSanitarioDaTelaDePlanos['epocas'] = [
  'aguas',
  'aguas',
  'aguas',
  'seca',
  'seca',
  'seca',
  'seca',
  'seca',
  'seca',
  'aguas',
  'aguas',
  'aguas',
];

type Item = ItemDoCalendarioDaTelaDePlanos;

export type CategoriaLida = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly tecnica: boolean;
};

export type LidoDoCalendario = {
  readonly ano: number;
  readonly revisao: number | null;
  readonly categorias: ReadonlyArray<CategoriaLida>;
  readonly categoriasPublicadas: ReadonlyArray<CategoriaLida>;
  readonly categoriasAnteriores: ReadonlyArray<CategoriaLida>;
  readonly produtos: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly modelos: ReadonlyArray<{ readonly id: string; readonly nome: string; readonly origem: string }>;
  readonly publicada: {
    readonly numero: number;
    readonly vigenteDesde: string | null;
    readonly itens: readonly Item[];
  } | null;
  readonly rascunho: readonly Item[] | null;
};

function chaveDosItens(itens: readonly Item[]) {
  return itens
    .map((item) => `${item.produtoId}:${String(item.dose)}:${item.unidadeDose}:${String(item.obrigatorio)}`)
    .sort()
    .join('|');
}

function dataBrasileira(iso: string | null) {
  if (iso === null) return '';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia ?? ''}/${mes ?? ''}/${ano ?? ''}`;
}

function celulaDosItens(
  itens: readonly Item[],
  publicados: readonly Item[],
  nomes: ReadonlyMap<string, string>,
): CelulaDoCalendarioDaTelaDePlanos | null {
  if (itens.length === 0 && publicados.length === 0) return null;
  const obrigatoria = itens.some((item) => item.obrigatorio);
  const texto = itens.map((item) => nomes.get(item.produtoId) ?? 'Produto inativo').join(' + ');
  return {
    texto: itens.length === 0 ? 'Removido' : `${texto}${obrigatoria ? ' · obrig.' : ''}`,
    itens,
    obrigatoria: obrigatoria ? 'sim' : 'nao',
    alterada: chaveDosItens(itens) === chaveDosItens(publicados) ? 'nao' : 'sim',
    erro: null,
  };
}

type EntradaDaCategoria = {
  readonly categoria: CategoriaLida;
  readonly atuais: readonly Item[];
  readonly publicados: readonly Item[];
  readonly nomes: ReadonlyMap<string, string>;
};

function categoriaDoCalendario({
  categoria,
  atuais,
  publicados,
  nomes,
}: EntradaDaCategoria): CategoriaDoCalendarioDaTelaDePlanos {
  const doMes = (itens: readonly Item[], mes: number) => itens.filter((item) => item.mes === mes);
  return {
    id: categoria.id,
    nome: categoria.nome,
    detalhe: '',
    celulas: Array.from({ length: MESES_DO_ANO }, (_, indice) =>
      celulaDosItens(doMes(atuais, indice + 1), doMes(publicados, indice + 1), nomes),
    ),
  };
}

function itensPorCategoria(itens: readonly Item[]): ReadonlyMap<string, readonly Item[]> {
  const porCategoria = new Map<string, Item[]>();
  for (const item of itens) {
    porCategoria.set(item.categoriaId, [...(porCategoria.get(item.categoriaId) ?? []), item]);
  }
  return porCategoria;
}

function linhasRetiradas(
  { atuais, publicados }: { readonly atuais: readonly Item[]; readonly publicados: readonly Item[] },
  conhecidas: readonly CategoriaLida[],
  nomes: ReadonlyMap<string, string>,
) {
  const atuaisPorId = itensPorCategoria(atuais);
  const publicadosPorId = itensPorCategoria(publicados);
  const ids = new Set([...atuaisPorId.keys(), ...publicadosPorId.keys()]);
  return [...ids].map((id) => {
    const linha = categoriaDoCalendario({
      categoria: conhecidas.find((categoria) => categoria.id === id) ?? {
        id,
        codigo: id,
        nome: 'Categoria retirada',
        tecnica: false,
      },
      atuais: atuaisPorId.get(id) ?? [],
      publicados: publicadosPorId.get(id) ?? [],
      nomes,
    });
    const celulas = linha.celulas.map((celula) =>
      celula === null || celula.itens.length === 0 ? celula : { ...celula, erro: ERRO_DA_RETIRADA },
    );
    return { ...linha, detalhe: CATEGORIA_RETIRADA, celulas };
  });
}

function montarCategorias(lido: LidoDoCalendario, nomes: ReadonlyMap<string, string>) {
  const grade = lido.categorias.filter((categoria) => !categoria.tecnica);
  const publicadas = lido.categoriasPublicadas.filter((categoria) => !categoria.tecnica);
  const conhecidas = [...lido.categoriasPublicadas, ...lido.categoriasAnteriores];
  const itensPublicados = lido.publicada?.itens ?? [];
  const publicados = remapearCategoriasPeloCodigo(itensPublicados, grade, conhecidas);
  const atuais = remapearCategoriasPeloCodigo(lido.rascunho ?? itensPublicados, grade, conhecidas);
  const publicadosPorId = itensPorCategoria(publicados.naGrade);
  const atuaisPorId = itensPorCategoria(atuais.naGrade);
  const categorias = grade.map((categoria) =>
    categoriaDoCalendario({
      categoria,
      atuais: atuaisPorId.get(categoria.id) ?? [],
      publicados: publicadosPorId.get(categoria.id) ?? [],
      nomes,
    }),
  );
  const publicadosNaVersao = itensPorCategoria(itensPublicados);
  const categoriasPublicadas = publicadas.map((categoria) =>
    categoriaDoCalendario({
      categoria,
      atuais: publicadosNaVersao.get(categoria.id) ?? [],
      publicados: publicadosNaVersao.get(categoria.id) ?? [],
      nomes,
    }),
  );
  return {
    categorias: [
      ...categorias,
      ...linhasRetiradas({ atuais: atuais.retirados, publicados: publicados.retirados }, conhecidas, nomes),
    ],
    categoriasPublicadas,
  };
}

export function calendarioSanitarioDoLido(lido: LidoDoCalendario): DadosDoCalendarioSanitarioDaTelaDePlanos {
  const nomes = new Map(lido.produtos.map((produto) => [produto.id, produto.nome]));
  const numero = lido.publicada?.numero ?? 0;
  return {
    ano: lido.ano,
    revisao: lido.revisao,
    produtos: lido.produtos,
    titulo: `Calendário sanitário ${String(lido.ano)}`,
    versaoPublicada: numero,
    modeloDeBase: '',
    substitui: numero > 1 ? `v${String(numero - 1)}` : '',
    vigenteDesde: dataBrasileira(lido.publicada?.vigenteDesde ?? null),
    epocas: EPOCAS_DO_ANO,
    ...montarCategorias(lido, nomes),
    modelos: lido.modelos,
  };
}
