import type { DecisaoDeAutorizacao } from '../autorizacao/autorizar.ts';
import { paraInstante } from '../compartilhado/datas.ts';
import { anotarNoHistorico, aplicarEAnotar } from './aplicarLancamento.ts';
import { eventoJaNoPacote } from './correcaoNoCampo.ts';
import { diaNaFazenda } from './hojeDoLancamento.ts';
import { lancamentoForaDaJanelaDoCampo } from './janelaDoCampo.ts';
import type { LancamentoDoCampo } from './lancamento.ts';
import type { PacoteDoCampo, SituacaoDoEvento } from './pacoteDoCampo.ts';
import { pacoteBaixado } from './pacoteSemDados.ts';

export type SituacaoNaFila =
  'aguardando_envio' | 'aceito' | 'em_revisao' | 'aguardando_aprovacao' | 'rejeitado' | 'anulado' | 'recusado';

export type LancamentoNaFila = {
  readonly lancamento: LancamentoDoCampo;
  readonly autorId: string;
  readonly hoje: string;
  readonly decisao: DecisaoDeAutorizacao;
  readonly situacao: SituacaoNaFila;
  readonly enviadoEm?: string | null;
};

const FORA_DA_FOTO: ReadonlyArray<SituacaoNaFila> = ['recusado', 'rejeitado', 'anulado'];

function situacaoSoNoHistorico({ situacao, decisao }: LancamentoNaFila): SituacaoDoEvento | undefined {
  if (situacao === 'em_revisao' || situacao === 'aguardando_aprovacao') return situacao;
  const vaiParaAprovacao = situacao === 'aguardando_envio' && decisao === 'pode_com_aprovacao';
  return vaiParaAprovacao ? 'aguardando_aprovacao' : undefined;
}

function aceitoJaSomadoNoServidor(pacote: PacoteDoCampo, item: LancamentoNaFila): boolean {
  if (item.situacao !== 'aceito' || !pacoteBaixado(pacote)) return false;
  const geradoEm = paraInstante(Date.parse(pacote.geradoEm));
  const aceitoDepoisDoPacote = Date.parse(item.enviadoEm ?? '') > geradoEm;
  const diaDoPacote = diaNaFazenda(geradoEm, pacote.fuso);
  return !aceitoDepoisDoPacote || lancamentoForaDaJanelaDoCampo(item.lancamento.diaFato, diaDoPacote);
}

function somarNaFoto(pacote: PacoteDoCampo, item: LancamentoNaFila): PacoteDoCampo {
  const { lancamento, autorId, hoje } = item;
  if (eventoJaNoPacote(pacote, lancamento.id) || FORA_DA_FOTO.includes(item.situacao)) return pacote;
  if (aceitoJaSomadoNoServidor(pacote, item)) return pacote;
  const situacao = situacaoSoNoHistorico(item);
  if (situacao !== undefined) return anotarNoHistorico(pacote, lancamento, { autorId, situacao });
  const aplicado = aplicarEAnotar(pacote, lancamento, { autorId, hoje });
  return aplicado.ok ? aplicado.valor : pacote;
}

export function fotoDoAparelho(pacote: PacoteDoCampo, fila: ReadonlyArray<LancamentoNaFila>): PacoteDoCampo {
  return fila.reduce(somarNaFoto, pacote);
}
