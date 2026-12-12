import { esquemaDoPedidoDoConvite, type PedidoDoConvite } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDeConvites } from '../_compartilhado/convites.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

type Resposta = {
  readonly id: string;
  readonly versao?: number;
  readonly token?: string;
  readonly expiraEm?: string;
  readonly emailEnviado?: boolean | undefined;
};

export function definirGerirConvite(servidor: ServidorDeConvites): DefinicaoDaFuncao<PedidoDoConvite, Resposta> {
  return {
    nome: 'gerir-convite',
    entrada: esquemaDoPedidoDoConvite,
    executar: async (pedido, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const feito =
        pedido.tipo === 'criar'
          ? await servidor.convidar(autor, { id: pedido.id, email: pedido.email, nome: pedido.nome, alvo: pedido.alvo })
          : await servidor.revogar(autor, { id: pedido.id, versao: pedido.versao });
      return feito.ok ? sucesso(feito.valor) : falha(falhaDoCasoDeUso(feito.erro));
    },
  };
}
