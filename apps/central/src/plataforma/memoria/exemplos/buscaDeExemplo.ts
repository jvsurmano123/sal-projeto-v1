import { TAMANHO_DA_PAGINA_DA_BUSCA } from '@central/dominio';

type ItemDeExemplo = { readonly tipo: string; readonly titulo: string; readonly contexto: string };

type PedidoDeExemplo = {
  readonly termo: string;
  readonly tipos: ReadonlyArray<string>;
  readonly deslocamento: number;
};

function semAcento(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

export function paginaDaBuscaDeExemplo<I extends ItemDeExemplo>(itens: ReadonlyArray<I>, pedido: PedidoDeExemplo) {
  const termo = semAcento(pedido.termo);
  const achados = itens.filter(
    (item) => pedido.tipos.includes(item.tipo) && semAcento(`${item.titulo} ${item.contexto}`).includes(termo),
  );
  return {
    resultados: achados.slice(pedido.deslocamento, pedido.deslocamento + TAMANHO_DA_PAGINA_DA_BUSCA),
    total: achados.length,
  };
}
