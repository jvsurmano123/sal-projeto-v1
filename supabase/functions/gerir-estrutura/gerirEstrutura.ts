import { esquemaDoPedidoDaEstrutura, type ItemDaEstruturaGravado, type PedidoDaEstrutura } from '@central/contratos';
import { autorizar, falha, sucesso } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from '../_compartilhado/autenticacao.ts';
import type { ServidorDaEstrutura } from '../_compartilhado/estruturaDaFazenda.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirGerirEstrutura(
  servidor: ServidorDaEstrutura,
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
): DefinicaoDaFuncao<PedidoDaEstrutura, ItemDaEstruturaGravado> {
  return {
    nome: 'gerir-estrutura',
    entrada: esquemaDoPedidoDaEstrutura,
    executar: async ({ id, comando }, { usuario, log }) => {
      const autor = await lerUsuarioParaAutorizar(usuario.id);
      const permitido = autorizar(autor, { tipo: 'cadastrar_pasto' }, { id: comando.fazendaId });
      if (!permitido.ok) return falha(falhaDoCasoDeUso(permitido.erro));
      const gravado = await servidor.executar({ id, autorId: usuario.id, pedido: comando });
      if (!gravado.ok) return falha(falhaDoCasoDeUso(gravado.erro));
      log.com({ fazendaId: comando.fazendaId }).informar(`estrutura da fazenda: ${comando.tipo}`);
      return sucesso(gravado.valor);
    },
  };
}
