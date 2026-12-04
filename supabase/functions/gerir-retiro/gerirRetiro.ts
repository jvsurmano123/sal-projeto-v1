import { esquemaDoPedidoDoRetiro, type PedidoDoRetiro, type RetiroGravado } from '@central/contratos';
import { autorizar, falha, sucesso } from '@central/dominio';
import type { ServidorDosRetiros } from '../_compartilhado/adaptadores/retirosDoServidor.ts';
import type { LeitorDoUsuarioParaAutorizar } from '../_compartilhado/autenticacao.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

export function definirGerirRetiro(
  servidor: ServidorDosRetiros,
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
): DefinicaoDaFuncao<PedidoDoRetiro, RetiroGravado> {
  return {
    nome: 'gerir-retiro',
    entrada: esquemaDoPedidoDoRetiro,
    executar: async ({ id, comando }, { usuario }) => {
      const autor = await lerUsuarioParaAutorizar(usuario.id);
      const permitido = autorizar(autor, { tipo: 'cadastrar_pasto' }, { id: comando.fazendaId });
      if (!permitido.ok) return falha(falhaNaFuncao('sem_permissao', { codigo: 'sem_permissao' }));
      const pedido =
        comando.tipo === 'criar'
          ? { tipo: 'criar' as const, id, fazendaId: comando.fazendaId, nome: comando.nome }
          : { tipo: 'inativar' as const, id, fazendaId: comando.fazendaId };
      const gravado = await servidor.executar(pedido);
      return gravado.ok
        ? sucesso(gravado.valor)
        : falha(
            falhaNaFuncao(
              gravado.erro.codigo === 'sem_permissao' ? 'sem_permissao' : 'defeito',
              { codigo: gravado.erro.codigo },
            ),
          );
    },
  };
}
