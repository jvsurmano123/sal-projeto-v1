import {
  esquemaDaSugestaoDecidida,
  esquemaDeDecidirSugestao,
  type DecidirSugestao,
  type SugestaoDecidida,
} from '@central/contratos';
import { falha, sucesso } from '@central/dominio';
import type { ServidorDasSugestoes } from '../_compartilhado/adaptadores/sugestoesDoServidor.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';

export function definirDecidirSugestao(
  servidor: ServidorDasSugestoes,
): DefinicaoDaFuncao<DecidirSugestao, SugestaoDecidida> {
  return {
    nome: 'decidir-sugestao',
    entrada: esquemaDeDecidirSugestao,
    executar: async (comando, { usuario }) => {
      const decidida = await servidor.decidir({ ...comando, autorId: usuario.id });
      if (!decidida.ok) {
        return falha(
          decidida.erro.codigo === 'sem_permissao'
            ? falhaNaFuncao('sem_permissao', { codigo: 'sem_permissao' })
            : falhaNaFuncao('regra', {
                codigo: decidida.erro.codigo === 'recusado' ? decidida.erro.motivo : decidida.erro.codigo,
              }),
        );
      }
      const validada = esquemaDaSugestaoDecidida.safeParse(decidida.valor);
      return validada.success
        ? sucesso(validada.data)
        : falha(falhaNaFuncao('defeito', { codigo: 'resposta_invalida' }));
    },
  };
}
