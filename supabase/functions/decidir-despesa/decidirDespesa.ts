import {
  esquemaDoPedidoDaDecisaoDaDespesa,
  type PedidoDaDecisaoDaDespesa,
  type RespostaDaDecisaoDaDespesa,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { DespesasDoServidor } from '../_compartilhado/despesasDoServidor.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

type DecisaoDoComando = { readonly decisao: 'aprovada' | 'recusada'; readonly motivo: string | null };

function lerComando(comando: PedidoDaDecisaoDaDespesa['comando']): DecisaoDoComando {
  if (comando.tipo === 'aprovar') return { decisao: 'aprovada', motivo: null };
  return { decisao: 'recusada', motivo: comando.motivo };
}

export function definirDecidirDespesa(
  servidor: DespesasDoServidor,
): DefinicaoDaFuncao<PedidoDaDecisaoDaDespesa, RespostaDaDecisaoDaDespesa> {
  return {
    nome: 'decidir-despesa',
    entrada: esquemaDoPedidoDaDecisaoDaDespesa,
    executar: async (pedido, { usuario }) => {
      const { decisao, motivo } = lerComando(pedido.comando);
      const decidida = await servidor.decidir({
        usuarioId: usuario.id,
        chave: pedido.chave,
        despesaId: pedido.id,
        decisao,
        motivo,
      });
      return decidida.ok ? sucesso(decidida.valor) : falha(falhaDoCasoDeUso(decidida.erro));
    },
  };
}
