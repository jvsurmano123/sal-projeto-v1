import { esquemaDoAceiteDoConvite, type AceiteDoConvite } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDeConvites } from '../_compartilhado/convites.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncaoPublica } from '../_compartilhado/manipuladorPublico.ts';

export function definirAceitarConvite(
  servidor: Pick<ServidorDeConvites, 'abrir' | 'aceitar'>,
): DefinicaoDaFuncaoPublica<AceiteDoConvite, unknown> {
  return {
    nome: 'aceitar-convite',
    entrada: esquemaDoAceiteDoConvite,
    executar: async (pedido) => {
      const feito =
        pedido.tipo === 'abrir'
          ? await servidor.abrir(pedido.token)
          : await servidor.aceitar({ token: pedido.token, nome: pedido.nome, senha: pedido.senha });
      return feito.ok ? sucesso(feito.valor) : falha(falhaDoCasoDeUso(feito.erro));
    },
  };
}
