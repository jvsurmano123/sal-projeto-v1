import {
  esquemaDoPedidoDoDocumentoDeDespesas,
  type GeracaoDoDocumentoDeDespesas,
  type PedidoDoDocumentoDeDespesas,
} from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { DespesasDoServidor, FalhaDasDespesas } from '../_compartilhado/despesasDoServidor.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

function gerar(
  servidor: DespesasDoServidor,
  pedido: PedidoDoDocumentoDeDespesas,
  usuarioId: string,
): Promise<Resultado<GeracaoDoDocumentoDeDespesas, FalhaDasDespesas>> {
  if (pedido.tipo === 'reembolso') {
    return servidor.gerarReembolso({ usuarioId, competencia: pedido.competencia });
  }
  if (pedido.clienteId === undefined) return Promise.resolve(falha({ codigo: 'cliente_obrigatorio' }));
  return servidor.gerarExtrato({ usuarioId, clienteId: pedido.clienteId, competencia: pedido.competencia });
}

export function definirGerarDocumentoDeDespesas(
  servidor: DespesasDoServidor,
): DefinicaoDaFuncao<PedidoDoDocumentoDeDespesas, GeracaoDoDocumentoDeDespesas> {
  return {
    nome: 'gerar-documento-de-despesas',
    entrada: esquemaDoPedidoDoDocumentoDeDespesas,
    executar: async (pedido, { usuario, log }) => {
      const gerado = await gerar(servidor, pedido, usuario.id);
      if (!gerado.ok) return falha(falhaDoCasoDeUso(gerado.erro));
      log.com({ usuarioId: usuario.id }).informar(`documento de despesas do tipo ${pedido.tipo} gerado`);
      return sucesso(gerado.valor);
    },
  };
}
