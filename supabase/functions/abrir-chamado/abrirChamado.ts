import { esquemaDeAbrirChamado, type AbrirChamado, type ChamadoAbertoNaResposta } from '@central/contratos';
import { dadosTecnicosSemSegredo, falha, rotaSemSegredo, semSegredos, sucesso } from '@central/dominio';
import type { ChamadosDoServidor } from '../_compartilhado/chamadosDoServidor.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirAbrirChamado(
  servidor: ChamadosDoServidor,
): DefinicaoDaFuncao<AbrirChamado, ChamadoAbertoNaResposta> {
  return {
    nome: 'abrir-chamado',
    entrada: esquemaDeAbrirChamado,
    executar: async (pedido, { usuario }) => {
      const aberto = await servidor.abrir({
        usuarioId: usuario.id,
        chave: pedido.chave,
        chamadoId: pedido.id,
        rota: rotaSemSegredo(pedido.rota),
        descricao: semSegredos(pedido.descricao),
        dadosTecnicos: dadosTecnicosSemSegredo(pedido.dadosTecnicos),
      });
      return aberto.ok ? sucesso(aberto.valor) : falha(falhaDoCasoDeUso(aberto.erro));
    },
  };
}
