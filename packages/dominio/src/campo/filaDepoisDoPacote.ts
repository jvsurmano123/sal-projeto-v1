import { paraInstante } from '../compartilhado/datas.ts';
import { eventoJaNoPacote } from './correcaoNoCampo.ts';
import type { LancamentoNaFila, SituacaoNaFila } from './fotoDoAparelho.ts';
import { diaNaFazenda } from './hojeDoLancamento.ts';
import { lancamentoForaDaJanelaDoCampo } from './janelaDoCampo.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';
import { pacoteBaixado } from './pacoteSemDados.ts';
import { situacaoParaQuemLancou } from './reenvioDoLancamento.ts';

export const DIAS_DO_ACEITO_NA_FILA = 7;

const UM_DIA_EM_MS = 86_400_000;

type Gerado = Pick<PacoteDoCampo, 'geradoEm'>;

function logoDepoisDe({ geradoEm }: Gerado): string {
  return new Date(Date.parse(geradoEm) + 1).toISOString();
}

export function instanteDoAceite(pacote: Gerado | null, agora: string): string {
  if (pacote === null || !pacoteBaixado(pacote)) return agora;
  return Date.parse(pacote.geradoEm) >= Date.parse(agora) ? logoDepoisDe(pacote) : agora;
}

export function pacoteMaisNovo(guardado: Gerado | null, recebido: Gerado): boolean {
  if (guardado === null || !pacoteBaixado(guardado)) return true;
  return !(Date.parse(recebido.geradoEm) < Date.parse(guardado.geradoEm));
}

export type ContextoDoPacote = {
  readonly aceitosAntes: ReadonlyArray<string>;
  readonly comFotoPendente: ReadonlyArray<string>;
};

export type MudancaNaFila = {
  readonly id: string;
  readonly situacao: SituacaoNaFila;
  readonly enviadoEm: string | null;
};

export type FilaDepoisDoPacote = {
  readonly mudancas: ReadonlyArray<MudancaNaFila>;
  readonly retirar: ReadonlyArray<string>;
};

function aceitoDepoisDe(pacote: Gerado, { enviadoEm }: Pick<LancamentoNaFila, 'enviadoEm'>): boolean {
  return Date.parse(enviadoEm ?? '') > Date.parse(pacote.geradoEm);
}

function situacaoNoPacote(pacote: PacoteDoCampo, id: string): SituacaoNaFila | undefined {
  const juntadaAoOriginal = eventoJaNoPacote(pacote, id) ? 'aceito' : undefined;
  return situacaoParaQuemLancou(pacote, id) ?? juntadaAoOriginal;
}

function mudancaDoItem(
  pacote: PacoteDoCampo,
  item: LancamentoNaFila,
  aceitosAntes: ReadonlyArray<string>,
): MudancaNaFila | null {
  const { id } = item.lancamento;
  const { situacao } = item;
  const noServidor = situacaoNoPacote(pacote, id);
  if (noServidor !== undefined && noServidor !== situacao) {
    return { id, situacao: noServidor, enviadoEm: noServidor === 'aceito' ? logoDepoisDe(pacote) : null };
  }
  if (situacao !== 'aceito' || aceitosAntes.includes(id) || eventoJaNoPacote(pacote, id)) return null;
  return aceitoDepoisDe(pacote, item) ? null : { id, situacao, enviadoEm: logoDepoisDe(pacote) };
}

function podeSair(pacote: PacoteDoCampo, item: LancamentoNaFila, contexto: ContextoDoPacote): boolean {
  const { id, diaFato } = item.lancamento;
  if (item.situacao !== 'aceito' || contexto.comFotoPendente.includes(id)) return false;
  const geradoEm = paraInstante(Date.parse(pacote.geradoEm));
  if (eventoJaNoPacote(pacote, id)) {
    return Date.parse(item.enviadoEm ?? '') < geradoEm - DIAS_DO_ACEITO_NA_FILA * UM_DIA_EM_MS;
  }
  const foraDaJanela = lancamentoForaDaJanelaDoCampo(diaFato, diaNaFazenda(geradoEm, pacote.fuso));
  return foraDaJanela && contexto.aceitosAntes.includes(id);
}

export function filaDepoisDoPacote(
  pacote: PacoteDoCampo,
  fila: ReadonlyArray<LancamentoNaFila>,
  contexto: ContextoDoPacote,
): FilaDepoisDoPacote {
  if (!pacoteBaixado(pacote)) return { mudancas: [], retirar: [] };
  const lidos = fila.map((item) => ({ item, mudanca: mudancaDoItem(pacote, item, contexto.aceitosAntes) }));
  return {
    mudancas: lidos.flatMap(({ mudanca }) => (mudanca === null ? [] : [mudanca])),
    retirar: lidos
      .filter(({ item, mudanca }) => mudanca === null && podeSair(pacote, item, contexto))
      .map(({ item }) => item.lancamento.id),
  };
}
