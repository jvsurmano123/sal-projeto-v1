import { esquemaDoPedidoDoRetiro, type PedidoDoRetiro, type RetiroGravado } from '@central/contratos';
import { autorizar, falha, sucesso } from '@central/dominio';
import type { ServidorDosRetiros } from '../_compartilhado/retiros.ts';
import type { LeitorDoUsuarioParaAutorizar } from '../_compartilhado/autenticacao.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

function pedidoDoComando(id: string, autorId: string, comando: PedidoDoRetiro['comando']) {
  if (comando.tipo === 'inativar') {
    return { tipo: 'inativar' as const, id, fazendaId: comando.fazendaId, autorId };
  }
  return { tipo: comando.tipo, id, fazendaId: comando.fazendaId, nome: comando.nome, autorId };
}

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
      const gravado = await servidor.executar(pedidoDoComando(id, usuario.id, comando));
      return gravado.ok
        ? sucesso(gravado.valor)
        : falha(
            falhaNaFuncao(gravado.erro.codigo === 'sem_permissao' ? 'sem_permissao' : 'defeito', {
              codigo: gravado.erro.codigo,
            }),
          );
    },
  };
}
