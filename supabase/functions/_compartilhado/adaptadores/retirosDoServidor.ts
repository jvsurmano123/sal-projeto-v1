import type { RetiroGravado } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';

export type ErroDoRetiro =
  | { readonly codigo: 'sem_permissao' }
  | { readonly codigo: 'falha_no_servidor' };

export type PedidoDoRetiroNoServidor =
  | { readonly tipo: 'criar'; readonly id: string; readonly fazendaId: string; readonly nome: string }
  | { readonly tipo: 'inativar'; readonly id: string; readonly fazendaId: string };

export type ServidorDosRetiros = {
  readonly executar: (pedido: PedidoDoRetiroNoServidor) => Promise<Resultado<RetiroGravado, ErroDoRetiro>>;
};

function executar(cliente: ClienteDoServidor) {
  return async (pedido: PedidoDoRetiroNoServidor): Promise<Resultado<RetiroGravado, ErroDoRetiro>> => {
    if (pedido.tipo === 'criar') {
      const criado = await cliente
        .from('retiro')
        .insert({ id: pedido.id, fazenda_id: pedido.fazendaId, nome: pedido.nome, ativo: true })
        .select('id')
        .single();
      if (criado.error !== null) return falha({ codigo: 'falha_no_servidor' });
      return sucesso({ id: criado.data.id, versao: 1 });
    }
    const inativado = await cliente
      .from('retiro')
      .update({ ativo: false })
      .eq('id', pedido.id)
      .eq('fazenda_id', pedido.fazendaId)
      .select('id')
      .single();
    if (inativado.error !== null) return falha({ codigo: 'falha_no_servidor' });
    const pastos = await cliente
      .from('pasto')
      .update({ ativo: false })
      .eq('retiro_id', pedido.id)
      .eq('fazenda_id', pedido.fazendaId);
    if (pastos.error !== null) return falha({ codigo: 'falha_no_servidor' });
    return sucesso({ id: inativado.data.id, versao: 1 });
  };
}

export function comporRetiros(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDosRetiros {
  const cliente = criarClienteDoServidor(ambiente);
  return { executar: executar(cliente) };
}
