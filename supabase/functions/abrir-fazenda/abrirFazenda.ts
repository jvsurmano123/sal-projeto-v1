import { esquemaDoPedidoDeAbrirFazenda, type FazendaAberta, type PedidoDeAbrirFazenda } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDoConsultor } from '../_compartilhado/consultor.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirAbrirFazenda(
  servidor: ServidorDoConsultor,
): DefinicaoDaFuncao<PedidoDeAbrirFazenda, FazendaAberta> {
  return {
    nome: 'abrir-fazenda',
    entrada: esquemaDoPedidoDeAbrirFazenda,
    executar: async ({ chave, fazendaId }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const aberta = await servidor.abrirFazenda({ chave, fazendaId, autor });
      if (!aberta.ok) return falha(falhaDoCasoDeUso(aberta.erro));
      return sucesso({
        fazendaId: aberta.valor.fazendaId,
        abertaEm: aberta.valor.abertaEm,
        abertaPor: aberta.valor.abertaPor,
      });
    },
  };
}
