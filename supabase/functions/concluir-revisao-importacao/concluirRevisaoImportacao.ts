import {
  esquemaDeConcluirRevisaoDaImportacao,
  type ConcluirRevisaoDaImportacao,
  type RevisaoDaImportacaoConcluidaNaResposta,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDaRevisaoDaImportacao } from '../_compartilhado/revisaoDaImportacao.ts';

export function definirConcluirRevisaoImportacao(
  servidor: ServidorDaRevisaoDaImportacao,
): DefinicaoDaFuncao<ConcluirRevisaoDaImportacao, RevisaoDaImportacaoConcluidaNaResposta> {
  return {
    nome: 'concluir-revisao-importacao',
    entrada: esquemaDeConcluirRevisaoDaImportacao,
    executar: async ({ fazendaId }, { usuario }) => {
      const revisor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const concluida = await servidor.concluirRevisaoDaImportacao({ usuario: revisor, fazendaId });
      if (!concluida.ok) return falha(falhaDoCasoDeUso(concluida.erro));
      return sucesso({
        fazendaId,
        revisorId: concluida.valor.revisorId,
        concluidaEm: new Date(concluida.valor.concluidaEm).toISOString(),
      });
    },
  };
}
