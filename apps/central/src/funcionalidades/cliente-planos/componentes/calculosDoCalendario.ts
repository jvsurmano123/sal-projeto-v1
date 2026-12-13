import type {
  CategoriaDoCalendarioDaTelaDePlanos,
  CelulaDoCalendarioDaTelaDePlanos,
  ItemDoCalendarioDaTelaDePlanos,
} from '@central/aplicacao';

type Produto = { readonly id: string; readonly nome: string };

type Categorias = readonly CategoriaDoCalendarioDaTelaDePlanos[];

const MENSAGENS_DA_RECUSA: Readonly<Record<string, string>> = {
  rascunho_desatualizado:
    'Outra pessoa mudou este rascunho depois que você abriu. Recarregue a tela e refaça a mudança.',
  versao_desatualizada: 'Saiu uma versão nova depois que você abriu. Recarregue a tela antes de publicar.',
  sem_rascunho: 'Não há rascunho para publicar. Salve uma mudança antes.',
  sem_permissao: 'Você não tem permissão para mudar o calendário desta fazenda.',
  categoria_fora_do_padrao:
    'Há item em categoria retirada do padrão. Copie para outra categoria ou remova antes de salvar; nada foi perdido na tela.',
  sem_conexao: 'Sem conexão. Nada foi gravado; tente de novo quando a internet voltar.',
};

export function mensagemDaRecusa(codigo: string) {
  return MENSAGENS_DA_RECUSA[codigo] ?? 'Não deu para gravar agora. Nada foi perdido na tela; tente de novo.';
}

export function celulaDosItens(
  itens: readonly ItemDoCalendarioDaTelaDePlanos[],
  produtos: readonly Produto[],
): CelulaDoCalendarioDaTelaDePlanos | null {
  if (itens.length === 0) return null;
  const obrigatoria = itens.some((item) => item.obrigatorio);
  const nomes = itens.map(
    (item) => produtos.find((produto) => produto.id === item.produtoId)?.nome ?? 'Produto inativo',
  );
  return {
    texto: `${nomes.join(' + ')}${obrigatoria ? ' · obrig.' : ''}`,
    itens,
    obrigatoria: obrigatoria ? 'sim' : 'nao',
    alterada: 'sim',
    erro: null,
  };
}

export function itensDoRascunho(categorias: Categorias): ItemDoCalendarioDaTelaDePlanos[] {
  return categorias.flatMap((categoria) => categoria.celulas.flatMap((celula) => celula?.itens ?? []));
}

export function itensMovidos(
  itens: readonly ItemDoCalendarioDaTelaDePlanos[],
  destino: { readonly categoriaId?: string; readonly mes?: number },
): ItemDoCalendarioDaTelaDePlanos[] {
  return itens.map((item) => ({ ...item, ...destino }));
}
