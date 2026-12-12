import {
  converterParaAVersaoAtual,
  esquemaDeDecidirLancamento,
  esquemaDoLancamentoDoCampo,
  type DecidirLancamento,
  type LancamentoDecidido,
} from '@central/contratos';
import { falha, sucesso, type LancamentoDoCampo } from '@central/dominio';
import { falhaDoCasoDeUso } from '../_compartilhado/falhaDoCasoDeUso.ts';
import type { ServidorDosLancamentos } from '../_compartilhado/lancamentosDoCampo.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';

function ajustarPeloPedido(ajuste: DecidirLancamento['ajuste']) {
  if (ajuste === undefined) return undefined;
  return (lancamento: LancamentoDoCampo): LancamentoDoCampo | null => {
    const lido = esquemaDoLancamentoDoCampo.safeParse({ ...lancamento, payload: ajuste.payload });
    if (!lido.success) return null;
    const atual = converterParaAVersaoAtual(lido.data);
    return 'codigo' in atual ? null : atual;
  };
}

export function definirDecidirLancamento(
  servidor: ServidorDosLancamentos,
): DefinicaoDaFuncao<DecidirLancamento, LancamentoDecidido> {
  return {
    nome: 'decidir-lancamento',
    entrada: esquemaDeDecidirLancamento,
    executar: async ({ ajuste, ...comando }, { usuario }) => {
      const decisor = await servidor.lerUsuarioParaAutorizar(usuario.id);
      const decidido = await servidor.decidirLancamento({
        usuario: decisor,
        ...comando,
        ajustar: ajustarPeloPedido(ajuste),
      });
      if (!decidido.ok) return falha(falhaDoCasoDeUso(decidido.erro));
      return sucesso({ eventoId: comando.eventoId, situacao: decidido.valor });
    },
  };
}
