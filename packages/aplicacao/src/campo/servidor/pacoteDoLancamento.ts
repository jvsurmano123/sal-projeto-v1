import { anotarNoHistorico, type LancamentoDoCampo, type PacoteDoCampo, type SituacaoDoEvento } from '@central/dominio';
import type { Avaliacao } from './avaliacaoDoLancamento.ts';

type PedidoDeHistorico = {
  readonly pacote: PacoteDoCampo;
  readonly lancamento: LancamentoDoCampo;
  readonly avaliacao: Avaliacao;
  readonly autorId: string;
  readonly situacao: SituacaoDoEvento;
};

export function pacoteComHistorico({
  pacote,
  lancamento,
  avaliacao,
  autorId,
  situacao,
}: PedidoDeHistorico): PacoteDoCampo {
  const base = situacao === 'aceito' && avaliacao.pacoteAplicado !== null ? avaliacao.pacoteAplicado : pacote;
  return anotarNoHistorico(base, lancamento, { autorId, situacao });
}

export function comSequencia(pacote: PacoteDoCampo, agregados: ReadonlyArray<string>): PacoteDoCampo {
  return { ...pacote, sequencia: pacote.sequencia + Math.max(agregados.length, 1) };
}

type PedidoDeGravacaoNoPacote = PedidoDeHistorico & { readonly agregados: ReadonlyArray<string> };

export function pacoteComGravacao({
  pacote,
  lancamento,
  avaliacao,
  autorId,
  situacao,
  agregados,
}: PedidoDeGravacaoNoPacote): PacoteDoCampo {
  const anotado = pacoteComHistorico({ pacote, lancamento, avaliacao, autorId, situacao });
  return situacao === 'aceito' ? comSequencia(anotado, agregados) : anotado;
}
