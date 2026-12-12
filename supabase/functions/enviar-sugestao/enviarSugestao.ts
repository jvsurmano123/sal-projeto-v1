import {
  esquemaDaAcaoDoConsultorNaSugestao,
  esquemaDaSugestaoDecidida,
  type AcaoDoConsultorNaSugestao,
  type SugestaoDecidida,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';
import type { ServidorDasSugestoes } from '../_compartilhado/sugestoes.ts';

export function definirEnviarSugestao(
  servidor: ServidorDasSugestoes,
): DefinicaoDaFuncao<AcaoDoConsultorNaSugestao, SugestaoDecidida> {
  return {
    nome: 'enviar-sugestao',
    entrada: esquemaDaAcaoDoConsultorNaSugestao,
    executar: async (comando, { usuario }) => {
      const autor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const enviada = await servidor.agirComoConsultor({ ...comando, usuario: autor });
      if (!enviada.ok) return falha(falhaDoCasoDeUso(enviada.erro));
      const validada = esquemaDaSugestaoDecidida.safeParse(enviada.valor);
      return validada.success
        ? sucesso(validada.data)
        : falha(falhaNaFuncao('defeito', { codigo: 'resposta_invalida' }));
    },
  };
}
