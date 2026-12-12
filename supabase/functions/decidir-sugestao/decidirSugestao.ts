import {
  esquemaDaSugestaoDecidida,
  esquemaDeDecidirSugestaoPelaFazenda,
  type DecidirSugestaoPelaFazenda,
  type SugestaoDecidida,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';
import type { ServidorDasSugestoes } from '../_compartilhado/sugestoes.ts';

export function definirDecidirSugestao(
  servidor: ServidorDasSugestoes,
): DefinicaoDaFuncao<DecidirSugestaoPelaFazenda, SugestaoDecidida> {
  return {
    nome: 'decidir-sugestao',
    entrada: esquemaDeDecidirSugestaoPelaFazenda,
    executar: async (comando, { usuario }) => {
      const decisor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const decidida = await servidor.decidirPelaFazenda({ ...comando, usuario: decisor });
      if (!decidida.ok) return falha(falhaDoCasoDeUso(decidida.erro));
      const validada = esquemaDaSugestaoDecidida.safeParse(decidida.valor);
      return validada.success
        ? sucesso(validada.data)
        : falha(falhaNaFuncao('defeito', { codigo: 'resposta_invalida' }));
    },
  };
}
