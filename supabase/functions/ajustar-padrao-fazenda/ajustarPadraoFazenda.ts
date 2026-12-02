import {
  esquemaDeAjustarPadraoDaFazenda,
  type AjustarPadraoDaFazenda,
  type AjusteDaFazendaRegistradoNaResposta,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import type { ServidorDosPadroesMaxima } from '../_compartilhado/padroesMaxima.ts';

export function definirAjustarPadraoFazenda(
  servidor: ServidorDosPadroesMaxima,
): DefinicaoDaFuncao<AjustarPadraoDaFazenda, AjusteDaFazendaRegistradoNaResposta> {
  return {
    nome: 'ajustar-padrao-fazenda',
    entrada: esquemaDeAjustarPadraoDaFazenda,
    executar: async ({ fazendaId, ajuste }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const casosDeUso = servidor.casosDeUsoDoAutor(usuario.id);
      const ajustado = await casosDeUso.ajustarPadraoDaFazenda({ usuario: autor, fazendaId, ajuste });
      if (!ajustado.ok) return falha(falhaDoCasoDeUso(ajustado.erro));
      const { ajuste: registrado, autorId, registradoEm } = ajustado.valor;
      return sucesso({
        fazendaId,
        justificativa: registrado.justificativa,
        valores: registrado.valores,
        autorId,
        registradoEm: new Date(registradoEm).toISOString(),
      });
    },
  };
}
