import type { PacoteDoCampo } from '@central/dominio';
import type { Avaliacao } from './avaliacaoDoLancamento.ts';
import type { ComandoDeRegistrarLancamento, GravacaoDoLancamento, ResultadoDeUmLancamento } from './portas.ts';

export type Tentativa = {
  readonly resultado: ResultadoDeUmLancamento;
  readonly pacote: PacoteDoCampo;
};

export type ResultadoDaTentativa =
  | { readonly tipo: 'refazer' }
  | { readonly tipo: 'erro'; readonly resultado: ResultadoDeUmLancamento }
  | { readonly tipo: 'gravado'; readonly resultado: ResultadoDeUmLancamento; readonly pacote: PacoteDoCampo };

type PedidoDaGravacao = {
  readonly comando: ComandoDeRegistrarLancamento;
  readonly pacote: PacoteDoCampo;
  readonly avaliacao: Pick<Avaliacao, 'decisao' | 'motivoDaRevisao' | 'agregados' | 'efeitos'>;
  readonly autorId: string;
};

export function comandoDaGravacao({ comando, pacote, avaliacao, autorId }: PedidoDaGravacao): GravacaoDoLancamento {
  return {
    lancamento: comando.lancamento,
    autorId,
    sessaoId: comando.usuario.id,
    aparelhoId: comando.aparelhoId,
    segredoHash: comando.segredoHash ?? '',
    sequencia: pacote.sequencia,
    decisao: avaliacao.decisao,
    motivoDaRevisao: avaliacao.motivoDaRevisao,
    agregados: avaliacao.agregados,
    efeitos: avaliacao.efeitos,
  };
}
