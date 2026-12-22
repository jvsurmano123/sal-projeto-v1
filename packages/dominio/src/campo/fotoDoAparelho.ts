import type { DecisaoDeAutorizacao } from '../autorizacao/autorizar.ts';
import { paraInstante } from '../compartilhado/datas.ts';
import { anotarNoHistorico, aplicarEAnotar } from './aplicarLancamento.ts';
import { eventoJaNoPacote } from './correcaoNoCampo.ts';
import { diaNaFazenda } from './hojeDoLancamento.ts';
import { lancamentoForaDaJanelaDoCampo } from './janelaDoCampo.ts';
import type { ErroDoCampo, LancamentoDoCampo } from './lancamento.ts';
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

const ESPERANDO_OS_NUMEROS: ReadonlyArray<SituacaoNaFila> = ['aguardando_envio', 'aceito'];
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

type Soma = { readonly foto: PacoteDoCampo; readonly erro: ErroDoCampo | null };

function somarNaFoto(pacote: PacoteDoCampo, item: LancamentoNaFila): Soma {
  const { lancamento, autorId, hoje } = item;
  const igual = { foto: pacote, erro: null };
  if (eventoJaNoPacote(pacote, lancamento.id) || FORA_DA_FOTO.includes(item.situacao)) return igual;
  if (aceitoJaSomadoNoServidor(pacote, item)) return igual;
  const situacao = situacaoSoNoHistorico(item);
  if (situacao !== undefined) return { foto: anotarNoHistorico(pacote, lancamento, { autorId, situacao }), erro: null };
  const aplicado = aplicarEAnotar(pacote, lancamento, { autorId, hoje });
  return aplicado.ok ? { foto: aplicado.valor, erro: null } : { foto: pacote, erro: aplicado.erro };
}

export type NaoRefletido = { readonly id: string; readonly codigo: ErroDoCampo['codigo'] };

export type FotoComNaoRefletidos = {
  readonly foto: PacoteDoCampo;
  readonly naoRefletidos: ReadonlyArray<NaoRefletido>;
};

export function fotoComNaoRefletidos(
  pacote: PacoteDoCampo,
  fila: ReadonlyArray<LancamentoNaFila>,
): FotoComNaoRefletidos {
  return fila.reduce<FotoComNaoRefletidos>(
    ({ foto, naoRefletidos }, item) => {
      const soma = somarNaFoto(foto, item);
      const ficouDeFora = soma.erro !== null && ESPERANDO_OS_NUMEROS.includes(item.situacao);
      return {
        foto: soma.foto,
        naoRefletidos: ficouDeFora
          ? [...naoRefletidos, { id: item.lancamento.id, codigo: soma.erro.codigo }]
          : naoRefletidos,
      };
    },
    { foto: pacote, naoRefletidos: [] },
  );
}

export function fotoDoAparelho(pacote: PacoteDoCampo, fila: ReadonlyArray<LancamentoNaFila>): PacoteDoCampo {
  return fotoComNaoRefletidos(pacote, fila).foto;
}
