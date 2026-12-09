import type { DecisaoDeAutorizacao } from '../autorizacao/autorizar.ts';
import { anotarNoHistorico, aplicarEAnotar } from './aplicarLancamento.ts';
import type { LancamentoDoCampo } from './lancamento.ts';
import type { PacoteDoCampo, SituacaoDoEvento } from './pacoteDoCampo.ts';

export type SituacaoNaFila =
  | 'aguardando_envio'
  | 'aceito'
  | 'em_revisao'
  | 'aguardando_aprovacao'
  | 'rejeitado'
  | 'anulado'
  | 'recusado'
  | 'aguardando_revisao';

export type LancamentoNaFila = {
  readonly lancamento: LancamentoDoCampo;
  readonly autorId: string;
  readonly hoje: string;
  readonly decisao: DecisaoDeAutorizacao;
  readonly situacao: SituacaoNaFila;
};

const FORA_DA_FOTO: ReadonlyArray<SituacaoNaFila> = ['recusado', 'rejeitado', 'anulado', 'aguardando_revisao'];

function situacaoSoNoHistorico({ situacao, decisao }: LancamentoNaFila): SituacaoDoEvento | undefined {
  if (situacao === 'em_revisao' || situacao === 'aguardando_aprovacao') return situacao;
  const vaiParaAprovacao = situacao === 'aguardando_envio' && decisao === 'pode_com_aprovacao';
  return vaiParaAprovacao ? 'aguardando_aprovacao' : undefined;
}

function somarNaFoto(pacote: PacoteDoCampo, item: LancamentoNaFila): PacoteDoCampo {
  const { lancamento, autorId, hoje } = item;
  if (pacote.eventos.some(({ id }) => id === lancamento.id) || FORA_DA_FOTO.includes(item.situacao)) return pacote;
  const situacao = situacaoSoNoHistorico(item);
  if (situacao !== undefined) return anotarNoHistorico(pacote, lancamento, { autorId, situacao });
  const aplicado = aplicarEAnotar(pacote, lancamento, { autorId, hoje });
  return aplicado.ok ? aplicado.valor : pacote;
}

export function fotoDoAparelho(pacote: PacoteDoCampo, fila: ReadonlyArray<LancamentoNaFila>): PacoteDoCampo {
  return fila.reduce(somarNaFoto, pacote);
}
