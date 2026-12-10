import type { RetiroGravado } from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { ErroDoRetiro, PedidoDoRetiroNoServidor, ServidorDosRetiros } from '../retiros.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';

function executar(cliente: ClienteDoServidor) {
  return async (pedido: PedidoDoRetiroNoServidor): Promise<Resultado<RetiroGravado, ErroDoRetiro>> => {
    if (pedido.tipo === 'inativar') {
      const inativado = await cliente.rpc('inativar_retiro', {
        p_retiro_id: pedido.id,
        p_fazenda_id: pedido.fazendaId,
        p_autor_id: pedido.autorId,
      });
      return inativado.error === null ? sucesso({ id: pedido.id, versao: 1 }) : falha({ codigo: 'falha_no_servidor' });
    }
    const gravado = await cliente.rpc('guardar_retiro', {
      p_retiro_id: pedido.id,
      p_fazenda_id: pedido.fazendaId,
      p_nome: pedido.nome,
      p_novo: pedido.tipo === 'criar',
      p_autor_id: pedido.autorId,
    });
    return gravado.error === null ? sucesso({ id: pedido.id, versao: 1 }) : falha({ codigo: 'falha_no_servidor' });
  };
}

export function comporRetiros(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDosRetiros {
  const cliente = criarClienteDoServidor(ambiente);
  return { executar: executar(cliente) };
}
