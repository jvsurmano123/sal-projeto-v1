import {
  esquemaDeResponderChamado,
  type ChamadoRespondidoNaResposta,
  type ResponderChamado,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ChamadosDoServidor } from '../_compartilhado/chamadosDoServidor.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirResponderChamado(
  servidor: ChamadosDoServidor,
): DefinicaoDaFuncao<ResponderChamado, ChamadoRespondidoNaResposta> {
  return {
    nome: 'responder-chamado',
    entrada: esquemaDeResponderChamado,
    executar: async (pedido, { usuario }) => {
      const respondido = await servidor.responder({
        usuarioId: usuario.id,
        chave: pedido.chave,
        chamadoId: pedido.chamadoId,
        resposta: pedido.resposta,
      });
      return respondido.ok ? sucesso(respondido.valor) : falha(falhaDoCasoDeUso(respondido.erro));
    },
  };
}
