import {
  esquemaDeGuardarVedacaoPlanejada,
  type GuardarVedacaoPlanejada,
  type VedacaoPlanejadaGravada,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDaPastagemExtra } from '../_compartilhado/pastagemExtra.ts';

export function definirGuardarVedacaoPlanejada(
  servidor: ServidorDaPastagemExtra,
): DefinicaoDaFuncao<GuardarVedacaoPlanejada, VedacaoPlanejadaGravada> {
  return {
    nome: 'guardar-vedacao-planejada',
    entrada: esquemaDeGuardarVedacaoPlanejada,
    executar: async ({ chave, ...comando }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const casos = servidor.casosDeUsoDoComando(chave);
      const gravada = await casos.guardarVedacaoPlanejada({ ...comando, chave, autorId: autor.id, usuario: autor });
      if (!gravada.ok) return falha(falhaDoCasoDeUso(gravada.erro));
      const { fazendaId, pastoId, inicio, fim, motivo, gravadaEm } = gravada.valor;
      return sucesso({ fazendaId, pastoId, inicio, fim, motivo, gravadaEm });
    },
  };
}
