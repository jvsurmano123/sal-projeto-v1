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

export type LidoDoCalendario = {
  readonly ano: number;
  readonly revisao: number | null;
  readonly categorias: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
  readonly produtos: ReadonlyArray<{ readonly id: string; readonly nome: string }>;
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

function categoriaDoCalendario(
  categoria: { readonly id: string; readonly nome: string },
  lido: LidoDoCalendario,
  nomes: ReadonlyMap<string, string>,
): CategoriaDoCalendarioDaTelaDePlanos {
  const publicados = lido.publicada?.itens ?? [];
  const atuais = lido.rascunho ?? publicados;
  const doMes = (itens: readonly Item[], mes: number) =>
    itens.filter((item) => item.categoriaId === categoria.id && item.mes === mes);
  return {
    id: categoria.id,
    nome: categoria.nome,
    detalhe: '',
    celulas: Array.from({ length: MESES_DO_ANO }, (_, indice) =>
      celulaDosItens(doMes(atuais, indice + 1), doMes(publicados, indice + 1), nomes),
    ),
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
    categorias: lido.categorias.map((categoria) => categoriaDoCalendario(categoria, lido, nomes)),
    modelos: [],
  };
}
