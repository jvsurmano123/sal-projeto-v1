import type { Resultado } from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao, type FalhaDoComando } from './chamarFuncao.ts';

export type TipoDoDocumentoDoCliente = 'plano_tatico' | 'metas' | 'tabela_precos';

export type PedidoDoDocumentoDoCliente = {
  readonly fazendaId: string;
  readonly tipo: TipoDoDocumentoDoCliente;
  readonly ano: number | null;
  readonly acao: 'rascunho' | 'publicar';
  readonly entrada: Readonly<Record<string, unknown>>;
};

export function salvarDocumentoDoCliente(
  cliente: ClienteSupabase,
  pedido: PedidoDoDocumentoDoCliente,
): Promise<Resultado<unknown, FalhaDoComando>> {
  return chamarFuncao(cliente, 'salvar-documento-do-cliente', pedido);
}
