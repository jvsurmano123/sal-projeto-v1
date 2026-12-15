import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { LancamentoDoCampo } from './lancamento.ts';
import type { EventoDoPacote, PacoteDoCampo, SituacaoDoEvento } from './pacoteDoCampo.ts';

export type ErroDoReenvio = { readonly codigo: 'reenvio_invalido' };

function jaFoiReenviado(pacote: PacoteDoCampo, rejeitadoId: string, lancamentoId: string): boolean {
  return pacote.eventos.some(
    ({ id, tipo, corrigeEventoId }) => corrigeEventoId === rejeitadoId && tipo !== 'correcao' && id !== lancamentoId,
  );
}

function podeReenviar(rejeitado: EventoDoPacote | undefined, lancamento: LancamentoDoCampo, autorId: string) {
  return (
    rejeitado !== undefined &&
    rejeitado.situacao === 'rejeitado' &&
    rejeitado.tipo === lancamento.tipo &&
    rejeitado.autorId === autorId
  );
}

export function conferirReenvio(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
  autorId: string,
): Resultado<null, ErroDoReenvio> {
  const rejeitadoId = lancamento.corrigeEventoId;
  if (rejeitadoId === undefined) return sucesso(null);
  const rejeitado = pacote.eventos.find(({ id }) => id === rejeitadoId);
  if (!podeReenviar(rejeitado, lancamento, autorId)) return falha({ codigo: 'reenvio_invalido' });
  return jaFoiReenviado(pacote, rejeitadoId, lancamento.id) ? falha({ codigo: 'reenvio_invalido' }) : sucesso(null);
}

export function motivoDaRejeicao(pacote: PacoteDoCampo, eventoId: string): string | null {
  const evento = pacote.eventos.find(({ id }) => id === eventoId);
  return evento?.situacao === 'rejeitado' && !foiRecebidoComAlocacao(pacote, eventoId) ? (evento.motivo ?? null) : null;
}

function realocacaoDoRecebimento(pacote: PacoteDoCampo, eventoId: string): EventoDoPacote | undefined {
  const original = pacote.eventos.find(({ id }) => id === eventoId);
  if (original?.situacao !== 'rejeitado' || original.tipo !== 'transferencia') return undefined;
  return pacote.eventos.find(
    ({ corrigeEventoId, tipo, situacao, autorId }) =>
      corrigeEventoId === eventoId &&
      tipo === 'transferencia' &&
      autorId !== original.autorId &&
      (situacao === 'aceito' || situacao === 'em_revisao'),
  );
}

export function foiRecebidoComAlocacao(pacote: PacoteDoCampo, eventoId: string): boolean {
  return realocacaoDoRecebimento(pacote, eventoId) !== undefined;
}

export function situacaoParaQuemLancou(pacote: PacoteDoCampo, eventoId: string): SituacaoDoEvento | undefined {
  const evento = pacote.eventos.find(({ id }) => id === eventoId);
  if (evento === undefined) return undefined;
  return realocacaoDoRecebimento(pacote, eventoId)?.situacao ?? evento.situacao;
}
