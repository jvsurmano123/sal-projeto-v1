import {
  esquemaDaNovaSenhaProvisoria,
  type NovaSenhaProvisoriaGerada,
  type PedidoDaNovaSenhaProvisoria,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from '../_compartilhado/autenticacao.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDePessoasSemEmail } from '../_compartilhado/composicao.ts';

export function definirGerarNovaSenhaProvisoria(
  servidor: Pick<ServidorDePessoasSemEmail, 'novaSenhaProvisoria'>,
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
): DefinicaoDaFuncao<PedidoDaNovaSenhaProvisoria, NovaSenhaProvisoriaGerada> {
  return {
    nome: 'gerar-nova-senha-provisoria',
    entrada: esquemaDaNovaSenhaProvisoria,
    executar: async (pedido, { usuario }) => {
      const autor = await lerUsuarioParaAutorizar(usuario.id);
      const gerado = await servidor.novaSenhaProvisoria(autor, pedido);
      return gerado.ok ? sucesso(gerado.valor) : falha(falhaDoCasoDeUso(gerado.erro));
    },
  };
}
