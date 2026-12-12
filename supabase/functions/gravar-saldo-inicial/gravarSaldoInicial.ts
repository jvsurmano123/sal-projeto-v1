import {
  esquemaDoPedidoDoSaldoInicial,
  type PedidoDoSaldoInicialDaImplantacao,
  type SaldoInicialGravadoNaImplantacao,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDoConsultor } from '../_compartilhado/consultor.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirGravarSaldoInicial(
  servidor: ServidorDoConsultor,
): DefinicaoDaFuncao<PedidoDoSaldoInicialDaImplantacao, SaldoInicialGravadoNaImplantacao> {
  return {
    nome: 'gravar-saldo-inicial',
    entrada: esquemaDoPedidoDoSaldoInicial,
    executar: async (pedido, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const gravado = await servidor.gravarSaldoInicial({ ...pedido, autor });
      if (!gravado.ok) return falha(falhaDoCasoDeUso(gravado.erro));
      const { fazendaId, insumoId, quilos, gravadoEm } = gravado.valor;
      return sucesso({ fazendaId, insumoId, quilos, gravadoEm });
    },
  };
}
