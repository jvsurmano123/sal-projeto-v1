import type {
  CategoriaDoCalendarioDaTelaDePlanos,
  CelulaDoCalendarioDaTelaDePlanos,
  DadosDoCalendarioSanitarioDaTelaDePlanos,
  ItemDoCalendarioDaTelaDePlanos,
} from '@central/aplicacao';

const MESES_DO_ANO = 12;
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

function itensPorCategoria(
  itens: readonly Item[],
  chave: (item: Item) => string | undefined,
): ReadonlyMap<string, readonly Item[]> {
  const porCategoria = new Map<string, Item[]>();
  for (const item of itens) {
    const encontrada = chave(item);
    if (encontrada === undefined) continue;
    porCategoria.set(encontrada, [...(porCategoria.get(encontrada) ?? []), item]);
  }
  return porCategoria;
}

function mapasDosPublicados(publicadas: readonly CategoriaLida[], itensPublicados: readonly Item[]) {
  const codigoDaCategoriaPublicada = new Map(publicadas.map((categoria) => [categoria.id, categoria.codigo]));
  return {
    porId: itensPorCategoria(itensPublicados, (item) => item.categoriaId),
    porCodigo: itensPorCategoria(itensPublicados, (item) => codigoDaCategoriaPublicada.get(item.categoriaId)),
  };
}

function montarCategorias(lido: LidoDoCalendario, nomes: ReadonlyMap<string, string>) {
  const publicadas = lido.categoriasPublicadas.filter((categoria) => !categoria.tecnica);
  const itensPublicados = lido.publicada?.itens ?? [];
  const { porId, porCodigo } = mapasDosPublicados(publicadas, itensPublicados);
  const usaPublicadas = lido.rascunho === null && lido.publicada !== null;
  const publicadosDaGrade = usaPublicadas ? porId : porCodigo;
  const grade = usaPublicadas ? publicadas : lido.categorias.filter((categoria) => !categoria.tecnica);
  const atuaisPorId = itensPorCategoria(lido.rascunho ?? itensPublicados, (item) => item.categoriaId);
  const categorias = grade.map((categoria) =>
    categoriaDoCalendario({
      categoria,
      atuais: atuaisPorId.get(categoria.id) ?? [],
      publicados: publicadosDaGrade.get(usaPublicadas ? categoria.id : categoria.codigo) ?? [],
      nomes,
    }),
  );
  const categoriasPublicadas = publicadas.map((categoria) =>
    categoriaDoCalendario({
      categoria,
      atuais: porId.get(categoria.id) ?? [],
      publicados: porId.get(categoria.id) ?? [],
      nomes,
    }),
  );
  return { categorias, categoriasPublicadas };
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
