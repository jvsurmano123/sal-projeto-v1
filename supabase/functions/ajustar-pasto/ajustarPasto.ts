import type { AjusteDoPastoConferido } from '@central/aplicacao';
import { esquemaDeAjustarPasto, type AjustarPasto, type PastoAjustado } from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDoCadastroDoNucleo } from '../_compartilhado/cadastroDoNucleo.ts';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

function pastoAjustadoNaResposta(
  { fazendaId, pastoId, forrageiraId }: Pick<AjustarPasto, 'fazendaId' | 'pastoId' | 'forrageiraId'>,
  { parametros, areaEfetiva, suporte }: AjusteDoPastoConferido,
): PastoAjustado {
  return {
    fazendaId,
    pastoId,
    forrageiraId,
    areaEfetivaEmHa: areaEfetiva,
    parametros: {
      producaoPotencial: parametros.producaoPotencial,
      diferimento: parametros.diferimento,
      densidadeEmKgMsPorCm: parametros.densidadeEmKgMsPorCm,
      diasDeSafra: parametros.diasDeSafra,
      alturas: parametros.alturas,
      ofertaDeForragemNasAguas: parametros.ofertaDeForragemNasAguas,
      ofertaDeForragemNaSeca: parametros.ofertaDeForragemNaSeca,
    },
    suporte: {
      nasAguas: suporte.nasAguas,
      naSeca: suporte.naSeca,
      mediaDoAno: suporte.mediaDoAno,
      producaoEfetiva: suporte.producaoEfetiva,
    },
  };
}

export function definirAjustarPasto(
  servidor: ServidorDoCadastroDoNucleo,
): DefinicaoDaFuncao<AjustarPasto, PastoAjustado> {
  return {
    nome: 'ajustar-pasto',
    entrada: esquemaDeAjustarPasto,
    executar: async ({ chave, ...comando }, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const casosDeUso = servidor.casosDeUsoDoComando(chave);
      const ajustado = await casosDeUso.ajustarParametrosDoPasto({ usuario: autor, ...comando });
      if (!ajustado.ok) return falha(falhaDoCasoDeUso(ajustado.erro));
      return sucesso(pastoAjustadoNaResposta(comando, ajustado.valor));
    },
  };
}
