import {
  esquemaDeLerCapturaDoChamado,
  type CapturaDoChamadoNaResposta,
  type LerCapturaDoChamado,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ChamadosDoServidor } from '../_compartilhado/chamadosDoServidor.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirLerCapturaDoChamado(
  servidor: ChamadosDoServidor,
): DefinicaoDaFuncao<LerCapturaDoChamado, CapturaDoChamadoNaResposta> {
  return {
    nome: 'ler-captura-do-chamado',
    entrada: esquemaDeLerCapturaDoChamado,
    executar: async (pedido, { usuario }) => {
      const lida = await servidor.lerCaptura({ usuarioId: usuario.id, chamadoId: pedido.chamadoId });
      return lida.ok ? sucesso(lida.valor) : falha(falhaDoCasoDeUso(lida.erro));
    },
  };
}
