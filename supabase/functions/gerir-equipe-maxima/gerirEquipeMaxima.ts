import type { CarteiraLiberada } from '@central/aplicacao';
import { esquemaDoPedidoDaEquipeMaxima, type PedidoDaEquipeMaxima } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDaEquipeMaxima } from '../_compartilhado/equipeMaxima.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirGerirEquipeMaxima(
  servidor: ServidorDaEquipeMaxima,
): DefinicaoDaFuncao<PedidoDaEquipeMaxima, CarteiraLiberada> {
  return {
    nome: 'gerir-equipe-maxima',
    entrada: esquemaDoPedidoDaEquipeMaxima,
    executar: async (pedido, { usuario }) => {
      const feito = await servidor.gerir(usuario.id, pedido);
      return feito.ok ? sucesso(feito.valor) : falha(falhaDoCasoDeUso(feito.erro));
    },
  };
}
