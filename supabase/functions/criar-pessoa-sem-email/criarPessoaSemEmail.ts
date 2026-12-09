import {
  esquemaDoPedidoDaPessoaSemEmail,
  type PedidoDaPessoaSemEmail,
  type PessoaSemEmailCriada,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from '../_compartilhado/autenticacao.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDePessoasSemEmail } from '../_compartilhado/composicao.ts';

export function definirCriarPessoaSemEmail(
  servidor: Pick<ServidorDePessoasSemEmail, 'criarPessoa'>,
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
): DefinicaoDaFuncao<PedidoDaPessoaSemEmail, PessoaSemEmailCriada> {
  return {
    nome: 'criar-pessoa-sem-email',
    entrada: esquemaDoPedidoDaPessoaSemEmail,
    executar: async (pedido, { usuario }) => {
      const autor = await lerUsuarioParaAutorizar(usuario.id);
      const criado = await servidor.criarPessoa(autor, pedido);
      return criado.ok ? sucesso(criado.valor) : falha(falhaDoCasoDeUso(criado.erro));
    },
  };
}
