import type { FalhaDeConexao } from '@central/aplicacao';
import { esquemaDaLinhaDaBuscaNaCentral, type LinhaDaBuscaNaCentral } from '@central/contratos';
import { sucesso, TAMANHO_DA_PAGINA_DA_BUSCA, type Resultado, type TipoDaBuscaNaCentral } from '@central/dominio';
import type { ClienteSupabase } from './clienteSupabase.ts';
import { lerLinhas } from './leitorDaGestaoSupabase.ts';

export type PedidoDaBuscaNaCentral = {
  readonly termo: string;
  readonly tipos: ReadonlyArray<TipoDaBuscaNaCentral>;
  readonly deslocamento: number;
  readonly fazendaId?: string;
};

export type PaginaDaBuscaNaCentral = {
  readonly linhas: ReadonlyArray<LinhaDaBuscaNaCentral>;
  readonly total: number;
};

export async function buscarNaCentralSupabase(
  cliente: ClienteSupabase,
  pedido: PedidoDaBuscaNaCentral,
): Promise<Resultado<PaginaDaBuscaNaCentral, FalhaDeConexao>> {
  const argumentos = {
    p_termo: pedido.termo,
    p_tipos: [...pedido.tipos],
    p_limite: TAMANHO_DA_PAGINA_DA_BUSCA,
    p_deslocamento: pedido.deslocamento,
  };
  const resposta = await cliente.rpc(
    'buscar_na_central',
    pedido.fazendaId === undefined ? argumentos : { ...argumentos, p_fazenda_id: pedido.fazendaId },
  );
  const lidas = lerLinhas(resposta, esquemaDaLinhaDaBuscaNaCentral);
  if (!lidas.ok) return lidas;
  return sucesso({ linhas: lidas.valor, total: lidas.valor[0]?.total ?? 0 });
}
