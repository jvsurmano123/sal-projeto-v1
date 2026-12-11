import {
  esquemaDoPedidoDeEnvioDasDespesas,
  type PedidoDeEnvioDasDespesas,
  type RespostaDoEnvioDasDespesas,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { DespesasDoServidor } from '../_compartilhado/despesasDoServidor.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirEnviarDespesas(
  servidor: DespesasDoServidor,
): DefinicaoDaFuncao<PedidoDeEnvioDasDespesas, RespostaDoEnvioDasDespesas> {
  return {
    nome: 'enviar-despesas',
    entrada: esquemaDoPedidoDeEnvioDasDespesas,
    executar: async (pedido, { usuario }) => {
      const enviado = await servidor.enviarMes({
        usuarioId: usuario.id,
        chave: pedido.chave,
        competencia: pedido.mes,
      });
      return enviado.ok ? sucesso(enviado.valor) : falha(falhaDoCasoDeUso(enviado.erro));
    },
  };
}
