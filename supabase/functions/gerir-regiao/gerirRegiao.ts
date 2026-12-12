import { esquemaDoPedidoDaRegiao, type PedidoDaRegiao, type RegiaoGravada } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDasRegioes } from '../_compartilhado/regioes.ts';

export function definirGerirRegiao(servidor: ServidorDasRegioes): DefinicaoDaFuncao<PedidoDaRegiao, RegiaoGravada> {
  return {
    nome: 'gerir-regiao',
    entrada: esquemaDoPedidoDaRegiao,
    executar: async (pedido, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const feito = await servidor.gerir(autor, pedido);
      return feito.ok ? sucesso(feito.valor) : falha(falhaDoCasoDeUso(feito.erro));
    },
  };
}
