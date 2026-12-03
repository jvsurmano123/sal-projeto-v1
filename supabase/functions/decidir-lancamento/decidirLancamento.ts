import { esquemaDeDecidirLancamento, type DecidirLancamento, type LancamentoDecidido } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { ServidorDosLancamentos } from '../_compartilhado/lancamentosDoCampo.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

export function definirDecidirLancamento(
  servidor: ServidorDosLancamentos,
): DefinicaoDaFuncao<DecidirLancamento, LancamentoDecidido> {
  return {
    nome: 'decidir-lancamento',
    entrada: esquemaDeDecidirLancamento,
    executar: async (comando, { usuario }) => {
      const decisor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const decidido = await servidor.decidirLancamento({ usuario: decisor, ...comando });
      if (!decidido.ok) return falha(falhaDoCasoDeUso(decidido.erro));
      return sucesso({ eventoId: comando.eventoId, situacao: decidido.valor });
    },
  };
}
